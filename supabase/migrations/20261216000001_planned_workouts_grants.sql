-- New Supabase projects no longer grant table privileges to API roles automatically.
-- RLS still limits rows to the owner; this only lets the signed-in role reach the table.
grant select, insert, update, delete on table public.planned_workouts to authenticated;
