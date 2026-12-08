-- =============================================================
-- Profils, Rooms (groupes d'amis) et invitations
-- =============================================================

-- ---------- Profils ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(trim(display_name)) between 1 and 24),
  avatar text not null default '😎' check (char_length(avatar) <= 16),
  created_at timestamptz not null default now()
);

comment on table public.profiles is 'Profil public de chaque joueur (pseudo + avatar emoji).';

-- Crée automatiquement un profil vide à l'inscription.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Rooms ----------
-- Code d'invitation : 8 caractères sans ambiguïté (pas de 0/O, 1/I/L).
create function public.generate_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(8);
  code text := '';
begin
  for i in 0..7 loop
    code := code || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
  end loop;
  return code;
end;
$$;

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 40),
  emoji text not null default '🔥' check (char_length(emoji) <= 16),
  invite_code text not null unique default public.generate_invite_code(),
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

comment on table public.rooms is 'Groupe d''amis qui reçoit le même défi chaque jour.';

create table public.room_members (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create index room_members_user_id_idx on public.room_members (user_id);

-- ---------- Fonctions d'aide pour la RLS ----------
-- security definer : évite la récursion infinie des politiques sur room_members.
create function public.is_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.room_members
    where room_id = p_room_id and user_id = (select auth.uid())
  );
$$;

create function public.is_room_owner(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.room_members
    where room_id = p_room_id and user_id = (select auth.uid()) and role = 'owner'
  );
$$;

create function public.shares_room_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.room_members mine
    join public.room_members theirs on theirs.room_id = mine.room_id
    where mine.user_id = (select auth.uid()) and theirs.user_id = p_user_id
  );
$$;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;

-- Profils : je vois le mien et ceux des membres de mes groupes ; je ne modifie que le mien.
create policy "profiles_select_self_or_roommates" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or public.shares_room_with(id));

create policy "profiles_update_self" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Rooms : visibles par leurs membres, modifiables / supprimables par le créateur.
-- La création passe par la fonction create_room() (room + membre owner en une transaction).
create policy "rooms_select_members" on public.rooms
  for select to authenticated
  using (public.is_room_member(id));

create policy "rooms_update_owner" on public.rooms
  for update to authenticated
  using (public.is_room_owner(id))
  with check (public.is_room_owner(id));

create policy "rooms_delete_owner" on public.rooms
  for delete to authenticated
  using (public.is_room_owner(id));

-- Membres : visibles par les membres du groupe. On peut quitter un groupe,
-- et le créateur peut retirer quelqu'un. L'ajout passe par join_room().
create policy "room_members_select_members" on public.room_members
  for select to authenticated
  using (public.is_room_member(room_id));

create policy "room_members_delete_self_or_owner" on public.room_members
  for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_room_owner(room_id));

-- Empêche de modifier le code d'invitation ou le créateur via un simple UPDATE.
revoke update on public.rooms from authenticated;
grant update (name, emoji) on public.rooms to authenticated;
revoke update on public.profiles from authenticated;
grant update (display_name, avatar) on public.profiles to authenticated;

-- ---------- RPC ----------
create function public.create_room(p_name text, p_emoji text default '🔥')
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms;
begin
  if v_uid is null then
    raise exception 'Non connecté' using errcode = '28000';
  end if;
  if (select count(*) from public.room_members where user_id = v_uid and role = 'owner') >= 10 then
    raise exception 'Tu as déjà créé 10 groupes' using errcode = 'P0001';
  end if;

  insert into public.rooms (name, emoji, created_by)
  values (trim(p_name), coalesce(nullif(trim(p_emoji), ''), '🔥'), v_uid)
  returning * into v_room;

  insert into public.room_members (room_id, user_id, role)
  values (v_room.id, v_uid, 'owner');

  return v_room;
end;
$$;

-- Aperçu public d'une invitation (accessible sans compte, pour la page /rejoindre/[code]).
create function public.get_invite_preview(p_code text)
returns table (room_id uuid, name text, emoji text, member_count bigint, owner_name text, is_member boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id,
    r.name,
    r.emoji,
    (select count(*) from public.room_members m where m.room_id = r.id),
    p.display_name,
    exists (
      select 1 from public.room_members m
      where m.room_id = r.id and m.user_id = (select auth.uid())
    )
  from public.rooms r
  join public.profiles p on p.id = r.created_by
  where r.invite_code = upper(trim(p_code));
$$;

create function public.join_room(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room_id uuid;
begin
  if v_uid is null then
    raise exception 'Non connecté' using errcode = '28000';
  end if;

  select id into v_room_id from public.rooms where invite_code = upper(trim(p_code));
  if v_room_id is null then
    raise exception 'Lien d''invitation invalide ou expiré' using errcode = 'P0002';
  end if;

  if exists (select 1 from public.room_members where room_id = v_room_id and user_id = v_uid) then
    return v_room_id;
  end if;

  if (select count(*) from public.room_members where room_id = v_room_id) >= 20 then
    raise exception 'Ce groupe est complet (20 joueurs max)' using errcode = 'P0001';
  end if;

  insert into public.room_members (room_id, user_id) values (v_room_id, v_uid);
  return v_room_id;
end;
$$;

-- Génère un nouveau lien : l'ancien cesse de fonctionner.
create function public.regenerate_invite_code(p_room_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if not public.is_room_owner(p_room_id) then
    raise exception 'Seul le créateur du groupe peut changer le lien' using errcode = '42501';
  end if;
  update public.rooms set invite_code = public.generate_invite_code()
  where id = p_room_id
  returning invite_code into v_code;
  return v_code;
end;
$$;

-- Droits d'exécution : par défaut Postgres les donne à PUBLIC, on restreint.
revoke execute on function public.create_room(text, text) from public, anon;
revoke execute on function public.join_room(text) from public, anon;
revoke execute on function public.regenerate_invite_code(uuid) from public, anon;
revoke execute on function public.generate_invite_code() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.create_room(text, text) to authenticated;
grant execute on function public.join_room(text) to authenticated;
grant execute on function public.regenerate_invite_code(uuid) to authenticated;
grant execute on function public.get_invite_preview(text) to anon, authenticated;
