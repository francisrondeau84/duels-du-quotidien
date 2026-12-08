-- =============================================================
-- Défis quotidiens à heure aléatoire + abonnements Web Push
-- =============================================================

-- ---------- Catalogue des défis ----------
create table public.challenges (
  id bigint generated always as identity primary key,
  emoji text not null,
  title text not null check (char_length(title) between 1 and 60),
  description text not null check (char_length(description) between 1 and 200),
  points int not null default 50 check (points between 10 and 200),
  active boolean not null default true
);

comment on table public.challenges is 'Catalogue des défis (photo) tirés au sort chaque jour.';

insert into public.challenges (emoji, title, description) values
  ('🔵', 'Le truc le plus bleu', 'Prends en photo l''objet le plus bleu autour de toi.'),
  ('🟡', 'Quelque chose de jaune', 'Trouve un objet jaune et prends-le en photo.'),
  ('🥄', 'Ustensile mystère', 'Photographie l''ustensile de cuisine le plus bizarre que tu possèdes.'),
  ('🌿', 'Main verte', 'Prends en photo une plante (même en plastique, on ne juge pas).'),
  ('👟', 'Pieds du jour', 'Montre tes chaussures (ou tes chaussettes) du moment.'),
  ('☕', 'Pause méritée', 'Prends en photo ta boisson du moment.'),
  ('🪞', 'Grimace officielle', 'Selfie avec ta pire grimace. Plus c''est laid, mieux c''est.'),
  ('📚', 'Rat de bibliothèque', 'Photographie le livre le plus proche de toi.'),
  ('🔺', 'Triangle caché', 'Trouve un objet en forme de triangle.'),
  ('🐾', 'Ami à poils', 'Prends en photo un animal (une peluche compte).'),
  ('🔑', 'Trousseau', 'Montre tes clés avec style.'),
  ('🌅', 'Vue du jour', 'Prends en photo ce que tu vois par la fenêtre la plus proche.'),
  ('🍎', 'Fruit défendu', 'Photographie un fruit ou un légume.'),
  ('🔢', 'Le chiffre 7', 'Trouve le chiffre 7 quelque part autour de toi.'),
  ('🧦', 'Dépareillé', 'Montre deux objets qui ne vont pas du tout ensemble.'),
  ('🖊️', 'Arsenal', 'Photographie tous les stylos que tu trouves en 2 minutes.'),
  ('🌈', 'Arc-en-ciel', 'Aligne au moins 4 objets de couleurs différentes.'),
  ('🥸', 'Déguisement express', 'Selfie avec un accessoire improvisé sur la tête.'),
  ('🔠', 'Initiale', 'Trouve un objet qui commence par la première lettre de ton pseudo.'),
  ('💡', 'Lumière !', 'Photographie la source de lumière la plus originale autour de toi.');

alter table public.challenges enable row level security;
create policy "challenges_select_authenticated" on public.challenges
  for select to authenticated using (true);

-- ---------- Fuseau horaire de chaque joueur ----------
-- Détecté par le téléphone (Intl) ; les défis tombent à l'heure locale de chacun.
alter table public.profiles add column timezone text not null default 'Europe/Paris';

create function public.set_my_timezone(p_tz text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Non connecté' using errcode = '28000';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    raise exception 'Fuseau horaire inconnu' using errcode = '22023';
  end if;
  update public.profiles set timezone = p_tz where id = auth.uid();
end;
$$;

revoke execute on function public.set_my_timezone(text) from public, anon;
grant execute on function public.set_my_timezone(text) to authenticated;

-- ---------- Défi du jour par groupe ----------
-- Une heure LOCALE tirée au sort par groupe et par jour : chaque membre est notifié
-- à cette heure-là dans son propre fuseau (14h37 à Paris, 14h37 à Montréal…).
create table public.daily_challenges (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  day date not null,
  challenge_id bigint not null references public.challenges (id),
  local_time time not null,
  created_at timestamptz not null default now(),
  unique (room_id, day)
);

-- Libération du défi pour un joueur (= notification) : départ de son chrono.
create table public.daily_releases (
  daily_challenge_id uuid not null references public.daily_challenges (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  scheduled_at timestamptz not null,
  released_at timestamptz not null default now(),
  primary key (daily_challenge_id, user_id)
);

create index daily_releases_user_id_idx on public.daily_releases (user_id);

alter table public.daily_challenges enable row level security;
alter table public.daily_releases enable row level security;

-- Anti-spoiler : on ne voit un défi qu'une fois qu'il nous a été libéré.
create policy "daily_challenges_select_released" on public.daily_challenges
  for select to authenticated
  using (exists (
    select 1 from public.daily_releases r
    where r.daily_challenge_id = daily_challenges.id and r.user_id = (select auth.uid())
  ));

create policy "daily_releases_select_own" on public.daily_releases
  for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------- Abonnements Web Push ----------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%'),
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_success_at timestamptz
);

create index push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy "push_subscriptions_select_own" on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "push_subscriptions_delete_own" on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));

-- Enregistre (ou ré-attribue) l'abonnement de l'appareil à l'utilisateur courant.
-- security definer : si un autre compte s'était connecté sur ce téléphone avant,
-- l'endpoint lui est retiré au profit du compte courant.
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Non connecté' using errcode = '28000';
  end if;
  if p_endpoint not like 'https://%' or char_length(p_endpoint) > 1000
     or char_length(p_p256dh) > 200 or char_length(p_auth) > 100 then
    raise exception 'Abonnement invalide' using errcode = '22023';
  end if;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        user_agent = excluded.user_agent, created_at = now();
end;
$$;

revoke execute on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;

-- ---------- Planification (appelée par le cron avec la clé secrète) ----------
-- Tire au sort un défi et une heure locale dans [p_start_hour, p_end_hour[ pour chaque groupe,
-- pour hier, aujourd'hui et demain (UTC) : couvre tous les fuseaux, de UTC-12 à UTC+14.
create function public.plan_daily_challenges(p_start_hour int default 9, p_end_hour int default 21)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_utc_today date := (now() at time zone 'UTC')::date;
  v_day date;
  v_count int := 0;
  v_inserted int;
begin
  if p_start_hour < 0 or p_end_hour > 24 or p_start_hour >= p_end_hour then
    raise exception 'Fenêtre horaire invalide';
  end if;

  foreach v_day in array array[v_utc_today - 1, v_utc_today, v_utc_today + 1] loop
    insert into public.daily_challenges (room_id, day, challenge_id, local_time)
    select
      r.id,
      v_day,
      coalesce(
        -- défi actif tiré au hasard, en évitant ceux des 14 derniers jours du groupe…
        (
          select c.id from public.challenges c
          where c.active and c.id not in (
            select dc.challenge_id from public.daily_challenges dc
            where dc.room_id = r.id and dc.day > v_day - 14
          )
          order by random()
          limit 1
        ),
        -- … ou n'importe lequel si tout le catalogue a servi récemment.
        (select c.id from public.challenges c where c.active order by random() limit 1)
      ),
      (make_interval(hours => p_start_hour)
        + random() * make_interval(hours => p_end_hour - p_start_hour))::time
    from public.rooms r
    on conflict (room_id, day) do nothing;

    get diagnostics v_inserted = row_count;
    v_count := v_count + v_inserted;
  end loop;

  return v_count;
end;
$$;

-- Libère le défi du jour pour chaque joueur dont l'heure locale est passée, et renvoie
-- les libérations. "fresh" = heure dépassée de moins de 15 min : on envoie la notification
-- (un joueur qui rejoint un groupe l'après-midi voit le défi sans recevoir de notif en retard).
-- INSERT ... ON CONFLICT DO NOTHING garantit une seule notification, même si deux crons se chevauchent.
create function public.release_due_challenges()
returns table (
  daily_id uuid,
  user_id uuid,
  room_id uuid,
  room_name text,
  room_emoji text,
  challenge_emoji text,
  challenge_title text,
  fresh boolean
)
language sql
security definer
set search_path = ''
as $$
  with due as (
    select dc.id as daily_id, m.user_id,
           ((dc.day + dc.local_time) at time zone p.timezone) as scheduled_at
    from public.daily_challenges dc
    join public.room_members m on m.room_id = dc.room_id
    join public.profiles p on p.id = m.user_id
    where dc.day = (now() at time zone p.timezone)::date
      and ((dc.day + dc.local_time) at time zone p.timezone) <= now()
      and not exists (
        select 1 from public.daily_releases r
        where r.daily_challenge_id = dc.id and r.user_id = m.user_id
      )
  ),
  inserted as (
    insert into public.daily_releases (daily_challenge_id, user_id, scheduled_at)
    select daily_id, user_id, scheduled_at from due
    on conflict do nothing
    returning *
  )
  select i.daily_challenge_id, i.user_id, r.id, r.name, r.emoji, c.emoji, c.title,
         i.scheduled_at > now() - interval '15 minutes'
  from inserted i
  join public.daily_challenges dc on dc.id = i.daily_challenge_id
  join public.rooms r on r.id = dc.room_id
  join public.challenges c on c.id = dc.challenge_id;
$$;

revoke execute on function public.plan_daily_challenges(int, int) from public, anon, authenticated;
revoke execute on function public.release_due_challenges() from public, anon, authenticated;
grant execute on function public.plan_daily_challenges(int, int) to service_role;
grant execute on function public.release_due_challenges() to service_role;
