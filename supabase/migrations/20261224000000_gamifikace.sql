-- Atlas: gamification (docs/features/19-gamifikace.md).
--
-- XP, level, weekly streak, attributes and earned badges are NOT stored: Atlas computes them
-- from the workout history every time, so edits, deletions and formula changes re-score everything.
-- Stored here is only what the history can't tell:
--
--   user_settings      weekly target, game on/off, muscle groups not tracked
--   week_pauses        weeks marked as a pause (illness, holiday): the streak neither breaks nor grows
--   badges             badge catalog from the coach (atlas.badges/v1), seeded with the coach's first catalog
--   session_exercises  + challenge_revealed_at, challenge_manual (coach's challenges in workout mode)
--
-- Run in the TEST project first, then production. Safe to run more than once.

-- 1) Settings -----------------------------------------------------------------

create table if not exists public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  weekly_target integer not null default 2 check (weekly_target between 1 and 5),
  game_enabled boolean not null default true,
  hidden_groups text[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;
drop policy if exists "user_settings_own" on public.user_settings;
create policy "user_settings_own" on public.user_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 2) Pause weeks ----------------------------------------------------------------

create table if not exists public.week_pauses (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),  -- Monday
  reason text check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (user_id, week_start)
);

alter table public.week_pauses enable row level security;
drop policy if exists "week_pauses_own" on public.week_pauses;
create policy "week_pauses_own" on public.week_pauses
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 3) Badge catalog ----------------------------------------------------------------

create table if not exists public.badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  code text not null check (char_length(code) <= 60 and code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 60),
  description text not null check (char_length(description) between 1 and 200),
  icon text not null default 'award' check (char_length(icon) <= 40),
  tier text not null check (tier in ('bronze', 'silver', 'gold')),
  xp integer not null default 0 check (xp between 0 and 200),
  hidden boolean not null default false,          -- secret badge: shown as ??? until earned
  active boolean not null default true,           -- retired badges are kept, never deleted
  rule jsonb not null,                            -- condition, validated by the app (src/lib/game/badges.ts)
  created_by text not null default 'coach' check (created_by in ('coach', 'atlas')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, code)
);

alter table public.badges enable row level security;
drop policy if exists "badges_own" on public.badges;
create policy "badges_own" on public.badges
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 4) Challenge state in workout mode ------------------------------------------------

alter table public.session_exercises
  add column if not exists challenge_revealed_at timestamptz,
  add column if not exists challenge_manual boolean;   -- answer to a "manual" challenge

-- 5) Grants: this project does not grant new tables to API roles (the coach's MCP uses service_role).

grant select, insert, update, delete on table public.user_settings, public.week_pauses, public.badges
  to authenticated, service_role;

-- 6) The coach's first catalog (27 badges, 2026-12-17) for every existing user -----------

insert into public.badges (user_id, code, name, description, icon, tier, xp, hidden, rule)
select u.id, v.code, v.name, v.description, v.icon, v.tier, v.xp, v.hidden, v.rule
from auth.users u
cross join (values
  ('prvni-krok', 'První krok', 'Odcvičený první trénink v Atlasu.', 'flag', 'bronze', 20, false, '{"type": "workouts_total", "gte": 1}'::jsonb),
  ('treninky-25', 'Čtvrtstovka', '25 odcvičených tréninků.', 'calendar', 'silver', 80, false, '{"type": "workouts_total", "gte": 25}'::jsonb),
  ('treninky-100', 'Stovka tréninků', '100 odcvičených tréninků.', 'calendar', 'gold', 200, false, '{"type": "workouts_total", "gte": 100}'::jsonb),
  ('serie-4-tydny', 'Měsíc v rytmu', '4 týdny po sobě aspoň 2 tréninky.', 'flame', 'bronze', 50, false, '{"type": "streak_weeks", "gte": 4}'::jsonb),
  ('serie-12-tydnu', 'Čtvrtletí bez výmluv', '12 týdnů po sobě aspoň 2 tréninky.', 'flame', 'gold', 150, false, '{"type": "streak_weeks", "gte": 12}'::jsonb),
  ('bench-95', 'Bench 95', 'Odhad 1RM na bench pressu aspoň 95 kg.', 'dumbbell', 'bronze', 60, false, '{"type": "e1rm", "exercise_id": "bench-press", "gte": 95}'::jsonb),
  ('bench-100', 'Stovka na benchi', 'Odhad 1RM na bench pressu aspoň 100 kg.', 'dumbbell', 'silver', 120, false, '{"type": "e1rm", "exercise_id": "bench-press", "gte": 100}'::jsonb),
  ('bench-100-real', 'Opravdová stovka', 'Bench press 100 kg aspoň na 1 opakování.', 'dumbbell', 'gold', 200, true, '{"type": "weight", "exercise_id": "bench-press", "gte": 100, "reps_gte": 1}'::jsonb),
  ('drep-125', 'Dřep 125', 'Odhad 1RM na dřepu aspoň 125 kg.', 'dumbbell', 'bronze', 60, false, '{"type": "e1rm", "exercise_id": "drep-velka-cinka", "gte": 125}'::jsonb),
  ('drep-2xbw', 'Dvojnásobek', 'Odhad 1RM na dřepu aspoň 2× tělesná váha.', 'dumbbell', 'gold', 180, false, '{"type": "e1rm_bw", "exercise_id": "drep-velka-cinka", "gte": 2}'::jsonb),
  ('mt-140', 'Mrtvý tah 140', 'Odhad 1RM na mrtvém tahu aspoň 140 kg.', 'dumbbell', 'silver', 100, false, '{"type": "e1rm", "exercise_id": "mrtvy-tah", "gte": 140}'::jsonb),
  ('mt-160', 'Mrtvý tah 160', 'Odhad 1RM na mrtvém tahu aspoň 160 kg.', 'dumbbell', 'gold', 180, false, '{"type": "e1rm", "exercise_id": "mrtvy-tah", "gte": 160}'::jsonb),
  ('ohp-bw-07', 'Nad hlavu', 'Odhad 1RM na tlaku nad hlavu aspoň 0,7× tělesná váha.', 'dumbbell', 'silver', 100, false, '{"type": "e1rm_bw", "exercise_id": "tlak-nad-hlavu-stoj", "gte": 0.7}'::jsonb),
  ('shyby-8', 'Osm na hrazdě', '8 shybů nadhmatem v jedné sérii.', 'bar', 'bronze', 60, false, '{"type": "reps", "exercise_id": "shyby", "gte": 8}'::jsonb),
  ('shyby-12', 'Tucet', '12 shybů nadhmatem v jedné sérii.', 'bar', 'gold', 150, false, '{"type": "reps", "exercise_id": "shyby", "gte": 12}'::jsonb),
  ('dipy-15', 'Bradla', '15 dipů v jedné sérii.', 'bar', 'silver', 80, false, '{"type": "reps", "exercise_id": "dipy", "gte": 15}'::jsonb),
  ('plank-120', 'Ocelový střed', 'Plank aspoň 120 s.', 'timer', 'silver', 60, false, '{"type": "hold_s", "exercise_id": "plank", "gte": 120}'::jsonb),
  ('klub-400', 'Klub 400', 'Bench aspoň 100, dřep 140 a mrtvý tah 160 kg (odhad 1RM).', 'trophy', 'gold', 200, false, '{"type": "all", "rules": [{"type": "e1rm", "exercise_id": "bench-press", "gte": 100}, {"type": "e1rm", "exercise_id": "drep-velka-cinka", "gte": 140}, {"type": "e1rm", "exercise_id": "mrtvy-tah", "gte": 160}]}'::jsonb),
  ('zada-500', 'Široká záda', '500 pracovních sérií na záda.', 'back', 'silver', 100, false, '{"type": "group_sets_total", "group": "back", "gte": 500}'::jsonb),
  ('tuny-100', 'Sto tun', 'Celkem zvednuto 100 000 kg.', 'weight', 'silver', 100, false, '{"type": "tonnage_total", "gte": 100000}'::jsonb),
  ('rekordy-10', 'Lovec rekordů', '10 osobních rekordů.', 'star', 'bronze', 50, false, '{"type": "records_total", "gte": 10}'::jsonb),
  ('presnost-5', 'Podle plánu', '5 tréninků po sobě na 100 % plánu.', 'check', 'silver', 80, false, '{"type": "adherence_streak", "gte": 5}'::jsonb),
  ('vyzvy-10', 'Vyzyvatel', '10 splněných výzev.', 'target', 'bronze', 50, false, '{"type": "challenges_completed", "gte": 10}'::jsonb),
  ('ranni-ptace', 'Ranní ptáče', '10 tréninků začatých před 7:00.', 'sun', 'bronze', 40, true, '{"type": "workout_time", "before": "07:00", "count": 10}'::jsonb),
  ('kardio-60', 'První hodina', 'Celkem 60 minut kardia.', 'heart', 'bronze', 30, false, '{"type": "cardio_minutes_total", "gte": 60}'::jsonb),
  ('kardio-500', 'Rozběhnutý', 'Celkem 500 minut kardia.', 'heart', 'silver', 80, false, '{"type": "cardio_minutes_total", "gte": 500}'::jsonb),
  ('kardio-2000', 'Vytrvalec', 'Celkem 2000 minut kardia.', 'heart', 'gold', 150, false, '{"type": "cardio_minutes_total", "gte": 2000}'::jsonb)
) as v (code, name, description, icon, tier, xp, hidden, rule)
on conflict (user_id, code) do nothing;
