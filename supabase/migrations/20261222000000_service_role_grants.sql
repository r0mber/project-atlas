-- Atlas: grants for the coach's MCP endpoint (docs/features/11-napojeni-coache.md).
-- The endpoint uses the Supabase secret key (role service_role). This project does not grant
-- new tables to API roles automatically, so service_role needs the same grants as authenticated.
-- Every future table: grant to both authenticated and service_role. Safe to run more than once.

grant select, insert, update, delete on table
  public.planned_workouts,
  public.workout_sessions,
  public.session_exercises,
  public.session_sets,
  public.exercises
to service_role;
