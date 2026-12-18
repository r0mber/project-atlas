import "server-only";
import type { BodyMeasurement } from "@/lib/progress/body";
import { db } from "@/lib/db";
import type { ProgressSet } from "@/lib/progress/stats";
import { matchByName, type CatalogExercise } from "@/lib/exercises/catalog";
import { exerciseKey, type LastSet, type LastTimes } from "@/lib/workout/last-time";
import { addToBook, type RecordBook } from "@/lib/workout/records";
import { getCatalog } from "./exercises";
import { describeSessionError } from "./workout-sessions";

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

/** Supabase returns at most 1000 rows per request by default, so read in pages. */
const PAGE = 1000;

type Embedded<T> = T | T[] | null;
const one = <T,>(v: Embedded<T>): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

type ExerciseRow = {
  name: string;
  replaced_with: string | null;
  type: string;
  skipped: boolean;
  exercise_id: string | null;
  replaced_exercise_id: string | null;
};

type SetRow = {
  session_id: string;
  kind: string;
  rpe: number | string | null;
  reps: number | null;
  duration_s: number | null;
  weight_kg: number | string | null;
  exercise: Embedded<ExerciseRow>;
  session: Embedded<{ started_at: string; status: string }>;
};

/**
 * The catalog exercise a workout exercise counts as: the replacement when replaced,
 * otherwise the planned one. Rows from before the catalog are paired by name;
 * anything still unpaired is keyed by its name.
 */
function identify(
  ex: ExerciseRow,
  byId: Map<string, CatalogExercise>,
  catalog: CatalogExercise[],
) {
  const replaced = ex.replaced_with?.trim();
  const found = replaced
    ? ((ex.replaced_exercise_id && byId.get(ex.replaced_exercise_id)) || matchByName(catalog, replaced))
    : ((ex.exercise_id && byId.get(ex.exercise_id)) || matchByName(catalog, ex.name));
  if (found) return { key: found.code, code: found.code as string | null, name: found.name };
  const name = (replaced || ex.name).trim();
  return { key: `nazev:${name}`, code: null, name };
}

/** All logged strength sets of finished workouts (no skipped sets, skipped or cardio exercises). */
export async function getProgressSets(): Promise<Result<ProgressSet[]>> {
  const { supabase } = await db();

  const loaded = await getCatalog();
  if (!loaded.ok) return loaded;
  const catalog = loaded.value;
  const byId = new Map(catalog.map((e) => [e.id, e]));

  const out: ProgressSet[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("session_sets")
      .select(
        "session_id, kind, reps, duration_s, weight_kg, rpe, completed_at, " +
          "exercise:session_exercises!session_sets_exercise_id_fkey!inner(name, replaced_with, type, skipped, exercise_id, replaced_exercise_id), " +
          "session:workout_sessions!session_sets_session_id_fkey!inner(started_at, status)",
      )
      .eq("session.status", "done")
      .eq("exercise.type", "strength")
      .eq("skipped", false)
      .order("completed_at")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) return { ok: false, error: describeSessionError(error) };

    for (const row of (data ?? []) as unknown as SetRow[]) {
      const ex = one(row.exercise);
      const session = one(row.session);
      if (!ex || !session) continue;
      const id = identify(ex, byId, catalog);
      out.push({
        sessionId: row.session_id,
        startedAt: session.started_at,
        key: id.key,
        code: id.code,
        exercise: id.name,
        kind: row.kind,
        reps: num(row.reps),
        durationS: num(row.duration_s),
        weightKg: num(row.weight_kg),
        rpe: num(row.rpe),
      });
    }
    if (!data || data.length < PAGE) break;
  }
  return { ok: true, value: out };
}

export type WorkoutDay = { id: string; title: string; startedAt: string };

/** Every finished workout (for the calendar and frequency), oldest first. */
export async function getWorkoutDays(): Promise<Result<WorkoutDay[]>> {
  const { supabase } = await db();

  const out: WorkoutDay[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("workout_sessions")
      .select("id, title, started_at")
      .eq("status", "done")
      .order("started_at")
      .range(from, from + PAGE - 1);
    if (error) return { ok: false, error: describeSessionError(error) };
    for (const r of data ?? []) out.push({ id: r.id, title: r.title, startedAt: r.started_at });
    if (!data || data.length < PAGE) break;
  }
  return { ok: true, value: out };
}

type LastSetRow = {
  session_id: string;
  kind: string;
  reps: number | null;
  duration_s: number | null;
  weight_kg: number | string | null;
  rpe: number | string | null;
  exercise: Embedded<ExerciseRow>;
  session: Embedded<{ started_at: string; status: string }>;
};

type LastCardioRow = ExerciseRow & {
  session_id: string;
  duration_min: number | string | null;
  distance_km: number | string | null;
  avg_hr: number | null;
  session: Embedded<{ started_at: string; status: string }>;
};

/**
 * For every exercise ever done: what was done on it in the latest finished workout
 * (logged sets without skipped ones, or the cardio result). Keyed by exerciseKey().
 */
export async function getLastTimes(): Promise<Result<LastTimes>> {
  const { supabase } = await db();

  const loaded = await getCatalog();
  if (!loaded.ok) return loaded;
  const catalog = loaded.value;
  const codeById = new Map(catalog.map((e) => [e.id, e.code]));
  const keyOf = (ex: ExerciseRow) =>
    exerciseKey(
      {
        code: (ex.exercise_id && codeById.get(ex.exercise_id)) || null,
        replacedCode: (ex.replaced_exercise_id && codeById.get(ex.replaced_exercise_id)) || null,
        name: ex.name,
        replacedWith: ex.replaced_with,
      },
      catalog,
    );

  const out: LastTimes = {};
  // A later workout replaces an earlier one, so compare start times.
  const newer = (key: string, startedAt: string) => !out[key] || out[key].startedAt < startedAt;

  // Strength: sets grouped by exercise, the newest workout wins.
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("session_sets")
      .select(
        "session_id, kind, reps, duration_s, weight_kg, rpe, completed_at, " +
          "exercise:session_exercises!session_sets_exercise_id_fkey!inner(name, replaced_with, type, skipped, exercise_id, replaced_exercise_id), " +
          "session:workout_sessions!session_sets_session_id_fkey!inner(started_at, status)",
      )
      .eq("session.status", "done")
      .eq("exercise.type", "strength")
      .eq("skipped", false)
      .order("completed_at")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) return { ok: false, error: describeSessionError(error) };

    for (const row of (data ?? []) as unknown as LastSetRow[]) {
      const ex = one(row.exercise);
      const session = one(row.session);
      if (!ex || !session) continue;
      const key = keyOf(ex);
      const set = {
        kind: row.kind as LastSet["kind"],
        reps: num(row.reps),
        durationS: num(row.duration_s),
        weightKg: num(row.weight_kg),
        rpe: num(row.rpe),
      };
      const current = out[key];
      if (current?.sessionId === row.session_id && current.type === "strength") current.sets.push(set);
      else if (newer(key, session.started_at)) {
        out[key] = { type: "strength", sessionId: row.session_id, startedAt: session.started_at, sets: [set] };
      }
    }
    if (!data || data.length < PAGE) break;
  }

  // Cardio: the result is stored on the exercise itself.
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("session_exercises")
      .select(
        "session_id, name, replaced_with, type, skipped, exercise_id, replaced_exercise_id, duration_min, distance_km, avg_hr, " +
          "session:workout_sessions!session_exercises_session_id_fkey!inner(started_at, status)",
      )
      .eq("session.status", "done")
      .eq("type", "cardio")
      .eq("skipped", false)
      .not("cardio_done_at", "is", null)
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) return { ok: false, error: describeSessionError(error) };

    for (const row of (data ?? []) as unknown as LastCardioRow[]) {
      const session = one(row.session);
      if (!session) continue;
      const key = keyOf(row);
      if (!newer(key, session.started_at)) continue;
      out[key] = {
        type: "cardio",
        sessionId: row.session_id,
        startedAt: session.started_at,
        durationMin: num(row.duration_min),
        distanceKm: num(row.distance_km),
        avgHr: row.avg_hr,
      };
    }
    if (!data || data.length < PAGE) break;
  }
  return { ok: true, value: out };
}

/** Best results per exercise from finished workouts (optionally only those started before `before`). */
export async function getRecordBook(before?: string): Promise<Result<RecordBook>> {
  const loaded = await getProgressSets();
  if (!loaded.ok) return loaded;
  const book: RecordBook = {};
  const limit = before ? Date.parse(before) : Infinity;
  for (const s of loaded.value) {
    if (Date.parse(s.startedAt) < limit) addToBook(book, s.key, s);
  }
  return { ok: true, value: book };
}

/** Error codes for a table that does not exist yet (migration not run). */
const MISSING_TABLE = new Set(["42P01", "PGRST205"]);

/**
 * Body weight readings, oldest first: from workout check-ins and from entries in Profil
 * (table body_weights). Before its migration runs, only check-ins are returned.
 */
export async function getBodyWeights(): Promise<Result<{ startedAt: string; kg: number }[]>> {
  const { supabase } = await db();
  const out: { startedAt: string; kg: number }[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("workout_sessions")
      .select("started_at, checkin")
      .eq("status", "done")
      .order("started_at")
      .range(from, from + PAGE - 1);
    if (error) return { ok: false, error: describeSessionError(error) };
    for (const r of data ?? []) {
      const kg = Number((r.checkin as { body_weight_kg?: unknown } | null)?.body_weight_kg);
      if (Number.isFinite(kg) && kg > 0) out.push({ startedAt: r.started_at, kg });
    }
    if (!data || data.length < PAGE) break;
  }
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("body_weights")
      .select("measured_at, kg")
      .order("day")
      .range(from, from + PAGE - 1);
    if (error) {
      if (error.code && MISSING_TABLE.has(error.code)) break;
      return { ok: false, error: `Chyba databáze: ${error.message}` };
    }
    for (const r of data ?? []) {
      if (r.kg === null) continue; // waist or composition alone that day
      const kg = Number(r.kg);
      if (Number.isFinite(kg) && kg > 0) out.push({ startedAt: r.measured_at, kg });
    }
    if (!data || data.length < PAGE) break;
  }
  out.sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  return { ok: true, value: out };
}

/** Columns added by migrations 20261226000000_body_composition.sql and 20261227000000_waist.sql (fallbacks without them). */
const MEASUREMENT_COLUMNS = [
  "day, measured_at, kg, waist_cm, muscle_kg, fat_pct, fat_kg, water_kg, bmi, bmr_kcal",
  "day, measured_at, kg, muscle_kg, fat_pct, fat_kg, water_kg, bmi, bmr_kcal",
  "day, measured_at, kg",
];
/** Undefined column (composition migration not run yet). */
const MISSING_COLUMN = new Set(["42703", "PGRST204"]);

const numOrNull = (v: unknown) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));

/**
 * Morning measurements entered in Profil (table body_weights), oldest first, with the optional waist and body
 * composition from the watch. Before their migrations run, those values are null.
 */
export async function getBodyMeasurements(): Promise<Result<BodyMeasurement[]>> {
  const { supabase } = await db();
  const out: BodyMeasurement[] = [];
  let variant = 0;
  for (let from = 0; ; from += PAGE) {
    const columns = MEASUREMENT_COLUMNS[variant];
    const { data, error } = await supabase
      .from("body_weights")
      .select(columns)
      .order("day")
      .range(from, from + PAGE - 1);
    if (error) {
      if (error.code && MISSING_TABLE.has(error.code)) break;
      if (error.code && MISSING_COLUMN.has(error.code) && variant < MEASUREMENT_COLUMNS.length - 1) {
        variant++;
        from -= PAGE;
        continue;
      }
      return { ok: false, error: `Chyba databáze: ${error.message}` };
    }
    for (const r of (data ?? []) as unknown as Record<string, unknown>[]) {
      out.push({
        day: String(r.day),
        measuredAt: String(r.measured_at),
        kg: numOrNull(r.kg),
        waistCm: numOrNull(r.waist_cm),
        muscleKg: numOrNull(r.muscle_kg),
        fatPct: numOrNull(r.fat_pct),
        fatKg: numOrNull(r.fat_kg),
        waterKg: numOrNull(r.water_kg),
        bmi: numOrNull(r.bmi),
        bmrKcal: numOrNull(r.bmr_kcal),
      });
    }
    if (!data || data.length < PAGE) break;
  }
  return { ok: true, value: out };
}
