-- Cancelled workouts are now deleted by the app instead of being marked 'abandoned'.
-- One-off cleanup of rows left over from before. Exercises and sets go with them (on delete cascade).
-- Safe to run more than once.
delete from public.workout_sessions where status = 'abandoned';
