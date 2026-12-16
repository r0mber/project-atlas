/**
 * Generates, from DEFAULT_EXERCISES in src/lib/exercises/catalog.ts:
 *   - the seed block of supabase/migrations/20261218000000_exercise_catalog.sql
 *   - docs/trainer/atlas-cviky.md (catalog file for the trainer's Claude project)
 *
 * Run: node scripts/generate-exercise-catalog.mts   (Node 22.18+ runs TypeScript directly)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { CODE_PATTERN, DEFAULT_EXERCISES, catalogMarkdown, normalizeName } from "../src/lib/exercises/catalog.ts";

const root = new URL("..", import.meta.url);
const migration = new URL("supabase/migrations/20261218000000_exercise_catalog.sql", root);
const trainerFile = new URL("docs/trainer/atlas-cviky.md", root);

// Sanity checks: valid, unique codes and names.
const codes = new Set<string>();
const names = new Set<string>();
for (const e of DEFAULT_EXERCISES) {
  if (!CODE_PATTERN.test(e.code) || e.code.length > 60) throw new Error(`Bad code: ${e.code}`);
  if (codes.has(e.code)) throw new Error(`Duplicate code: ${e.code}`);
  if (names.has(normalizeName(e.name))) throw new Error(`Duplicate name: ${e.name}`);
  codes.add(e.code);
  names.add(normalizeName(e.name));
}

const sql = (v: string) => `'${v.replace(/'/g, "''")}'`;
const rows = DEFAULT_EXERCISES.map(
  (e) =>
    `  (${sql(e.code)}, ${sql(e.name)}, ${sql(e.type)}, ${sql(e.muscleGroup)}, ${sql(e.equipment)}, ` +
    `array[${e.aliases.map((a) => sql(a.toLowerCase())).join(", ")}]::text[])`,
);
const seed = [
  "-- BEGIN SEED",
  "insert into public.exercises (user_id, code, name, type, muscle_group, equipment, aliases)",
  "select u.id, v.code, v.name, v.type, v.muscle_group, v.equipment, v.aliases",
  "from auth.users u",
  "cross join (values",
  rows.join(",\n"),
  ") as v (code, name, type, muscle_group, equipment, aliases)",
  "on conflict do nothing;",
  "-- END SEED",
].join("\n");

const before = readFileSync(migration, "utf8");
const after = before.replace(/-- BEGIN SEED[\s\S]*?-- END SEED/, seed);
writeFileSync(migration, after);

const today = new Date().toISOString().slice(0, 10);
writeFileSync(trainerFile, catalogMarkdown(DEFAULT_EXERCISES, today));

console.log(`${DEFAULT_EXERCISES.length} exercises -> migration seed + docs/trainer/atlas-cviky.md`);
