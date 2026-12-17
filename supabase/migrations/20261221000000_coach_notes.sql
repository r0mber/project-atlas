-- Atlas: things the AI coach writes back through its connector (docs/features/11-napojeni-coache.md).
--   workout_sessions.coach_review     the coach's evaluation of a finished workout, shown on its summary
--   workout_sessions.coach_review_at  when it was written
--   exercises.coach_note              a standing technique cue for an exercise, shown in workout mode
-- New columns on existing tables keep the table grants; safe to run more than once.

alter table public.workout_sessions
  add column if not exists coach_review text check (char_length(coach_review) <= 4000);

alter table public.workout_sessions
  add column if not exists coach_review_at timestamptz;

alter table public.exercises
  add column if not exists coach_note text check (char_length(coach_note) <= 500);

-- Grants stay as they were; repeated here so the step is self-contained.
grant select, insert, update, delete on table public.workout_sessions to authenticated;
grant select, insert, update, delete on table public.exercises to authenticated;
