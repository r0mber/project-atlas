-- Atlas: trainer feedback on the protocol.
--   session_sets.issues      what went wrong in a set: incomplete rep, spotter helped, form broke down
--   session_exercises.pain   pain during a specific exercise
-- Body weight goes into the check-in JSON (workout_sessions.checkin), no column needed.
-- New columns on existing tables keep the table grants; safe to run more than once.

alter table public.session_sets
  add column if not exists issues text[] not null default '{}'
    check (issues <@ array['incomplete', 'spotted', 'form']::text[]);

alter table public.session_exercises
  add column if not exists pain text check (char_length(pain) <= 300);

-- Grants stay as they were; repeated here so the step is self-contained.
grant select, insert, update, delete on table public.session_sets to authenticated;
grant select, insert, update, delete on table public.session_exercises to authenticated;
