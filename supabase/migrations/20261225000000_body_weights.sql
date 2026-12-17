-- Atlas: body weight entered on its own in Profil (docs/features/22-zapis-vahy.md).
-- Check-in weights stay in workout_sessions.checkin; the app and the coach combine both.
-- One row per day: a new entry on the same day replaces the earlier one. Safe to run more than once.

create table if not exists public.body_weights (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,                                   -- Europe/Prague day of the weighing
  kg numeric(5, 1) not null check (kg between 30 and 300),
  measured_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.body_weights enable row level security;
drop policy if exists "body_weights_own" on public.body_weights;
create policy "body_weights_own" on public.body_weights
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- This project does not grant new tables to API roles automatically (service_role = coach connector).
grant select, insert, update, delete on table public.body_weights to authenticated, service_role;
