-- Atlas: my own adjustments of the trainer's plan before the start (docs/features/16-upravy-planu.md).
-- The trainer's plan stays untouched in workout_sessions.workout; this is what I set up to do instead
-- (sets, reps, kg) for one exercise. Null = as the trainer planned.
-- Run in BOTH Supabase projects (production and the test one for Vercel Preview). Safe to run more than once.
-- Table grants (authenticated, service_role) already cover new columns.

alter table public.session_exercises add column if not exists adjusted_plan jsonb;
