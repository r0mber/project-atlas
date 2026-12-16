-- Atlas: queue of upcoming workouts imported from the AI trainer.
-- Each row = one workout from a plan (schema atlas.plan/v1), stored as JSON.

create table if not exists public.planned_workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position integer not null,
  status text not null default 'queued'
    check (status in ('queued', 'in_progress', 'done', 'skipped')),
  title text not null check (char_length(title) between 1 and 120),
  workout jsonb not null,
  trainer_note text,
  plan_schema text not null default 'atlas.plan/v1',
  imported_at timestamptz not null default now()
);

create index if not exists planned_workouts_user_queue_idx
  on public.planned_workouts (user_id, status, position);

alter table public.planned_workouts enable row level security;

create policy "planned_workouts_select_own" on public.planned_workouts
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "planned_workouts_insert_own" on public.planned_workouts
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "planned_workouts_update_own" on public.planned_workouts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "planned_workouts_delete_own" on public.planned_workouts
  for delete to authenticated using ((select auth.uid()) = user_id);
