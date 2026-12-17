-- Atlas: workout mode changes in the gym.
--   session_exercises.added_plan  plan of an exercise added during the workout (not in the trainer's plan);
--                                 such a row has plan_index null
--   session_exercises.superset    superset joined or split in the gym:
--                                 null = as the trainer planned it (plan "group"), '' = not in a superset,
--                                 'A'…'Z' = superset letter
-- New columns on existing tables keep the table grants; safe to run more than once.

alter table public.session_exercises
  alter column plan_index drop not null;

alter table public.session_exercises
  add column if not exists added_plan jsonb;

alter table public.session_exercises
  add column if not exists superset text check (superset ~ '^[A-Z]?$');

-- Every exercise comes either from the plan or was added in the gym.
alter table public.session_exercises
  drop constraint if exists session_exercises_plan_or_added;
alter table public.session_exercises
  add constraint session_exercises_plan_or_added check (plan_index is not null or added_plan is not null);

-- Grants stay as they were; repeated here so the step is self-contained.
grant select, insert, update, delete on table public.session_exercises to authenticated;
