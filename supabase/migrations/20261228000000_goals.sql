-- Atlas: goals agreed with the coach (docs/features/27-cile.md).
--
-- Stored is only the goal itself. How far the athlete is (current value, progress) is computed
-- from the workout history and body measurements every time. Atlas marks a goal `achieved`
-- (with the date) by itself once the data show it is met.
--
-- Goal types and their `target` (checked by the app, see src/lib/goals/schema.ts):
--   e1rm              {"kg"}                               exercise_id required
--   sets_reps_weight  {"sets", "reps", "kg", "rpe_max"?}   exercise_id required
--   reps              {"reps", "kg"?}                      exercise_id required
--   body_weight       {"kg", "direction": "up" | "down"}
--   waist_cm          {"max_cm"}
--   workouts_count    {"count", "since": "YYYY-MM-DD"}
--   manual            {}
--
-- Nothing is ever deleted by the app or the coach: a goal is retired with status = 'dropped'.
-- Run in the TEST project first, then production. Safe to run more than once.

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  code text not null check (char_length(code) <= 60 and code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 80),
  type text not null check (type in ('e1rm', 'sets_reps_weight', 'reps', 'body_weight', 'waist_cm', 'workouts_count', 'manual')),
  exercise_id text check (char_length(exercise_id) <= 60),          -- catalog code (exercises.code)
  target jsonb not null default '{}'::jsonb,
  due date,                                                           -- optional deadline
  status text not null default 'active' check (status in ('active', 'achieved', 'dropped')),
  achieved_at date,                                                   -- Europe/Prague day it was met
  note text check (char_length(note) <= 500),
  created_by text not null default 'athlete' check (created_by in ('athlete', 'coach')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, code),
  constraint goals_exercise_required check (
    (type in ('e1rm', 'sets_reps_weight', 'reps')) = (exercise_id is not null)
  )
);

create index if not exists goals_user_status_idx on public.goals (user_id, status);

alter table public.goals enable row level security;
drop policy if exists "goals_own" on public.goals;
create policy "goals_own" on public.goals
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- This project does not grant new tables to API roles automatically (service_role = coach connector).
grant select, insert, update, delete on table public.goals to authenticated, service_role;
