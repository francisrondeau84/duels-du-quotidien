-- Tests : planification aléatoire, anti-spoiler et abonnements push.
-- Lancer : psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f supabase/tests/daily_push.sql
begin;

insert into auth.users (id, email, instance_id, aud, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'a.daily@rls.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b1', 'b.daily@rls.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');

create or replace function pg_temp.as_user(p uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true),
         set_config('role', 'authenticated', true);
$$;
create or replace function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception 'ÉCHEC : %', label; end if;
  raise notice 'OK : %', label;
end $$;

create temp table t (k text primary key, v text);
grant all on t to authenticated, service_role;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into t select 'room', (public.create_room('Testeurs')).id;

-- Un utilisateur ne peut pas planifier ni libérer
do $$ begin
  perform public.plan_daily_challenges();
  raise exception 'ÉCHEC : authenticated peut planifier';
exception when insufficient_privilege then raise notice 'OK : planification réservée au serveur';
end $$;

-- A à Paris, B à New York, dans le même groupe
reset role;
update public.profiles set timezone = 'America/New_York' where id = '00000000-0000-0000-0000-0000000000b1';
insert into public.room_members (room_id, user_id) values ((select v::uuid from t where k='room'), '00000000-0000-0000-0000-0000000000b1');

-- Fuseau : seul un fuseau réel est accepté
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
do $$ begin
  perform public.set_my_timezone('Mars/Olympus');
  raise exception 'ÉCHEC : faux fuseau accepté';
exception when invalid_parameter_value then raise notice 'OK : fuseau inconnu refusé';
end $$;
select public.set_my_timezone('Europe/Paris');

-- Planification (rôle serveur)
reset role;
set local role service_role;
select pg_temp.ok(public.plan_daily_challenges(9, 21) = 3, 'défis planifiés pour hier, aujourd''hui et demain (UTC)');
select pg_temp.ok(public.plan_daily_challenges(9, 21) = 0, 'replanifier ne crée pas de doublon');
select pg_temp.ok(
  (select bool_and(local_time >= '09:00' and local_time < '21:00') from public.daily_challenges),
  'heures locales tirées entre 9h et 21h');
select pg_temp.ok(
  (select count(distinct local_time) > 1 from public.daily_challenges),
  'heures différentes d''un jour à l''autre');

-- Anti-spoiler : rien de libéré → invisible
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.ok((select count(*) from public.daily_challenges) = 0, 'défi invisible avant la notification');

-- Scénario déterministe : le défi du jour de Paris tombe "il y a 1 minute, heure locale".
-- Les autres jours sont mis à 23:59:59 (jamais dus pendant le test).
reset role;
update public.daily_challenges set local_time = '23:59:59';
update public.daily_challenges
  set local_time = ((now() at time zone 'Europe/Paris') - interval '1 minute')::time
  where day = (now() at time zone 'Europe/Paris')::date;
set local role service_role;
create temp table rel as select * from public.release_due_challenges();
select pg_temp.ok((select count(*) from rel) = 1, 'une seule libération : la joueuse de Paris');
select pg_temp.ok((select user_id from rel) = '00000000-0000-0000-0000-0000000000a1' and (select fresh from rel), 'Paris notifiée à son heure locale');
select pg_temp.ok((select count(*) from public.release_due_challenges()) = 0, 'jamais libéré deux fois');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.ok((select count(*) from public.daily_challenges) = 1, 'A voit son défi');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select pg_temp.ok((select count(*) from public.daily_challenges) = 0, 'B (New York, 6h de décalage) ne le voit pas encore');

-- B voyage à Paris : son heure locale est passée → libéré pour lui aussi
select public.set_my_timezone('Europe/Paris');
reset role;
set local role service_role;
select pg_temp.ok(
  (select count(*) from public.release_due_challenges() where user_id = '00000000-0000-0000-0000-0000000000b1') = 1,
  'après changement de fuseau, B reçoit le défi à l''heure de Paris');

-- Abonnements push
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select public.save_push_subscription('https://push.example/abc', 'p256', 'auth', 'test');
select pg_temp.ok((select count(*) from public.push_subscriptions) = 1, 'B enregistre son abonnement');
do $$ begin
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values ('00000000-0000-0000-0000-0000000000a1', 'https://push.example/x', 'k', 'a');
  raise exception 'ÉCHEC : insertion directe';
exception when insufficient_privilege then raise notice 'OK : insertion directe interdite';
end $$;
do $$ begin
  perform public.save_push_subscription('http://evil.local/x', 'k', 'a');
  raise exception 'ÉCHEC : endpoint non https accepté';
exception when invalid_parameter_value then raise notice 'OK : endpoint non HTTPS refusé';
end $$;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.ok((select count(*) from public.push_subscriptions) = 0, 'A ne voit pas l''abonnement de B');
-- Même téléphone, autre compte : l'abonnement passe à A
select public.save_push_subscription('https://push.example/abc', 'p256', 'auth', 'test');
select pg_temp.ok((select count(*) from public.push_subscriptions) = 1, 'appareil ré-attribué au compte connecté');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select pg_temp.ok((select count(*) from public.push_subscriptions) = 0, 'B ne reçoit plus les notifs de cet appareil');

rollback;
