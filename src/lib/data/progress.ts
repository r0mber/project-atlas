import "server-only";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ProgressSet } from "@/lib/progress/stats";
import { matchByName, type CatalogExercise } from "@/lib/exercises/catalog";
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
  await requireUser();
  const supabase = await createClient();

  const loaded = await getCatalog();
  if (!loaded.ok) return loaded;
  const catalog = loaded.value;
  const byId = new Map(catalog.map((e) => [e.id, e]));

  const out: ProgressSet[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("session_sets")
      .select(
        "session_id, kind, reps, duration_s, weight_kg, completed_at, " +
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
      });
    }
    if (!data || data.length < PAGE) break;
  }
  return { ok: true, value: out };
}

export type WorkoutDay = { id: string; title: string; startedAt: string };

/** Every finished workout (for the calendar and frequency), oldest first. */
export async function getWorkoutDays(): Promise<Result<WorkoutDay[]>> {
  await requireUser();
  const supabase = await createClient();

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
