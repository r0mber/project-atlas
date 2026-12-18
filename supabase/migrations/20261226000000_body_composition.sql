-- Atlas: body composition from the watch (Samsung Galaxy Watch) next to the morning weigh-in
-- (docs/features/23-slozeni-tela.md). Only kg stays required, the rest is optional.
-- Adds columns to body_weights from 20261225000000_body_weights.sql. Safe to run more than once.

alter table public.body_weights
  add column if not exists muscle_kg numeric(5, 1) check (muscle_kg between 5 and 150),     -- skeletal muscle
  add column if not exists fat_pct numeric(4, 1) check (fat_pct between 2 and 75),          -- body fat %
  add column if not exists fat_kg numeric(5, 1) check (fat_kg between 1 and 200),           -- body fat kg
  add column if not exists water_kg numeric(5, 1) check (water_kg between 5 and 150),       -- total body water
  add column if not exists bmi numeric(4, 1) check (bmi between 10 and 80),
  add column if not exists bmr_kcal integer check (bmr_kcal between 500 and 5000);          -- basal metabolic rate

-- Grants on the table already cover new columns; repeated so the file works on its own too.
grant select, insert, update, delete on table public.body_weights to authenticated, service_role;
