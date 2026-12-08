-- Tests de sécurité des Rooms. Lancer : psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rooms_rls.sql
begin;

insert into auth.users (id, email, instance_id, aud, role)
values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local',   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000c', 'eve@test.local',   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');

create temp table t (k text primary key, v text);
grant all on t to authenticated, anon;

create or replace function pg_temp.as_user(p uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true),
         set_config('role', 'authenticated', true);
$$;
create or replace function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if not cond then raise exception 'ÉCHEC : %', label; end if;
  raise notice 'OK : %', label;
end $$;

-- Le trigger a créé les profils
select pg_temp.ok((select count(*) from public.profiles) >= 3, 'profils créés automatiquement');

-- Alice crée un groupe
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
update public.profiles set display_name = 'Alice' where id = auth.uid();
insert into t select 'room', (public.create_room('Les Squatteurs', '🏋️')).id;
insert into t select 'code', invite_code from public.rooms where id = (select v::uuid from t where k='room');
select pg_temp.ok((select v from t where k='code') ~ '^[A-HJKMNP-Z2-9]{8}$', 'code d''invitation au bon format');
select pg_temp.ok((select role from public.room_members where user_id = auth.uid()) = 'owner', 'Alice est owner');

-- Insertion directe interdite (doit passer par create_room / join_room)
do $$ begin
  insert into public.rooms (name, created_by) values ('pirate', auth.uid());
  raise exception 'ÉCHEC : insertion directe dans rooms autorisée';
exception when insufficient_privilege then raise notice 'OK : insertion directe dans rooms refusée';
end $$;

-- Eve ne voit rien
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.ok((select count(*) from public.rooms) = 0, 'Eve ne voit pas le groupe');
select pg_temp.ok((select count(*) from public.room_members) = 0, 'Eve ne voit pas les membres');
select pg_temp.ok((select count(*) from public.profiles where display_name = 'Alice') = 0, 'Eve ne voit pas le profil d''Alice');
do $$ begin
  insert into public.room_members (room_id, user_id) values ((select v::uuid from t where k='room'), auth.uid());
  raise exception 'ÉCHEC : Eve s''ajoute sans invitation';
exception when insufficient_privilege then raise notice 'OK : Eve ne peut pas s''ajouter sans code';
end $$;

-- Aperçu public via le code (anon)
reset role;
set local role anon;
select pg_temp.ok((select name from public.get_invite_preview((select v from t where k='code'))) = 'Les Squatteurs', 'aperçu d''invitation accessible sans compte');
select pg_temp.ok((select count(*) from public.get_invite_preview('ZZZZZZZZ')) = 0, 'code inconnu : aucun aperçu');
do $$ begin
  perform public.join_room('X');
  raise exception 'ÉCHEC : anon peut appeler join_room';
exception when insufficient_privilege then raise notice 'OK : join_room interdit sans compte';
end $$;

-- Bob rejoint avec le code (en minuscules pour tester la normalisation)
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.ok(public.join_room(lower((select v from t where k='code'))) = (select v::uuid from t where k='room'), 'Bob rejoint avec le code');
select pg_temp.ok(public.join_room((select v from t where k='code')) = (select v::uuid from t where k='room'), 'rejoindre deux fois est sans effet');
select pg_temp.ok((select count(*) from public.room_members) = 2, 'Bob voit les 2 membres');
select pg_temp.ok((select count(*) from public.profiles where display_name = 'Alice') = 1, 'Bob voit le profil d''Alice');

-- Bob ne peut pas changer le lien, ni renommer, ni supprimer, ni exclure Alice
do $$ begin
  perform public.regenerate_invite_code((select v::uuid from t where k='room'));
  raise exception 'ÉCHEC : Bob change le lien';
exception when insufficient_privilege then raise notice 'OK : Bob ne peut pas changer le lien';
end $$;
update public.rooms set name = 'hack';
delete from public.rooms;
delete from public.room_members where user_id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.ok((select name from public.rooms) = 'Les Squatteurs', 'Bob ne peut ni renommer ni supprimer');
select pg_temp.ok((select count(*) from public.room_members) = 2, 'Bob ne peut pas exclure Alice');
do $$ begin
  update public.rooms set invite_code = 'AAAAAAAA';
  raise exception 'ÉCHEC : invite_code modifiable';
exception when insufficient_privilege then raise notice 'OK : invite_code non modifiable directement';
end $$;
do $$ begin
  update public.profiles set display_name = 'pwned' where id = '00000000-0000-0000-0000-00000000000a';
  if (select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a') = 'pwned' then
    raise exception 'ÉCHEC : Bob modifie le profil d''Alice';
  end if;
  raise notice 'OK : Bob ne modifie pas le profil d''Alice';
end $$;

-- Alice régénère le lien : l'ancien ne marche plus
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into t select 'code2', public.regenerate_invite_code((select v::uuid from t where k='room'));
select pg_temp.ok((select v from t where k='code2') <> (select v from t where k='code'), 'nouveau lien généré');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
do $$ begin
  perform public.join_room((select v from t where k='code'));
  raise exception 'ÉCHEC : ancien lien encore valide';
exception when no_data_found then raise notice 'OK : l''ancien lien ne marche plus';
end $$;

-- Bob quitte le groupe
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
delete from public.room_members where user_id = auth.uid();
select pg_temp.ok((select count(*) from public.rooms) = 0, 'Bob a quitté et ne voit plus le groupe');

-- Alice supprime le groupe : les membres partent avec
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
delete from public.rooms;
reset role;
select pg_temp.ok((select count(*) from public.room_members where room_id = (select v::uuid from t where k='room')) = 0, 'suppression du groupe en cascade');

rollback;
