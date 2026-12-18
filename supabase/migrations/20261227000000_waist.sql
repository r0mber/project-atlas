-- Atlas: waist circumference next to the morning measurement (docs/features/26-obvod-pasu.md).
-- Waist can be entered on its own, so weight (kg) is no longer required; each row must hold at least one value.
-- Adds to body_weights from 20261225000000_body_weights.sql and 20261226000000_body_composition.sql. Safe to run more than once.

alter table public.body_weights
  add column if not exists waist_cm numeric(4, 1) check (waist_cm between 50 and 150);

alter table public.body_weights alter column kg drop not null;

alter table public.body_weights drop constraint if exists body_weights_has_value;
alter table public.body_weights add constraint body_weights_has_value check (
  kg is not null or waist_cm is not null or muscle_kg is not null or fat_pct is not null
  or fat_kg is not null or water_kg is not null or bmi is not null or bmr_kcal is not null
);

-- Grants on the table already cover new columns; repeated so the file works on its own too.
grant select, insert, update, delete on table public.body_weights to authenticated, service_role;
