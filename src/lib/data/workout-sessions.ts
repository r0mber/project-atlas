import "server-only";
import { db } from "@/lib/db";
import { plannedExerciseSchema, plannedWorkoutSchema } from "@/lib/schemas/plan";
import { SET_ISSUES, SKIP_REASONS, type SetIssue, type SkipReason } from "@/lib/schemas/protocol";
import { matchByName } from "@/lib/exercises/catalog";
import type { CheckIn, ExerciseRef, SessionExercise, SessionSet, SetKind, WorkoutSession } from "@/lib/workout/types";
import type { PastSession } from "@/lib/workout/summary";

const MISSING_TABLE = new Set(["42P01", "PGRST205"]);
/** Unknown column: the catalog migration has not been run yet. */
const MISSING_COLUMN = new Set(["42703", "PGRST204"]);

export function describeSessionError(error: { code?: string; message: string }) {
  if (error.code && MISSING_TABLE.has(error.code)) {
    return "V databázi chybí tabulky pro režim tréninku. Spusť migraci podle návodu v docs/features/02-rezim-treninku.md.";
  }
  if (error.code && MISSING_COLUMN.has(error.code)) {
    return "V databázi chybí nové sloupce. Spusť v Supabase nejnovější migraci ze složky supabase/migrations.";
  }
  return `Chyba databáze: ${error.message}`;
}

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const SESSION_COLUMNS =
  "id, planned_workout_id, title, workout, status, started_at, finished_at, checkin, session_rpe, notes";
const EXERCISE_COLUMNS =
  "id, plan_index, sort_order, type, name, replaced_with, skipped, notes, duration_min, distance_km, avg_hr, max_hr, cardio_done_at, exercise_id, replaced_exercise_id, replacement, skip_reason, skip_note, pain, added_plan, superset, adjusted_plan";
const SET_COLUMNS =
  "id, exercise_id, planned_index, kind, reps, duration_s, weight_kg, rpe, note, completed_at, skipped, skip_reason, issues";

const num = (value: unknown) => (value === null || value === undefined ? null : Number(value));

/** Loads a session with its exercises and sets. `id` null = the running one. */
async function loadSession(id: string | null): Promise<Result<WorkoutSession | null>> {
  const { supabase } = await db();

  let query = supabase.from("workout_sessions").select(SESSION_COLUMNS);
  query = id ? query.eq("id", id) : query.eq("status", "in_progress");
  const { data: row, error } = await query.maybeSingle();
  if (error) return { ok: false, error: describeSessionError(error) };
  if (!row) return { ok: true, value: null };

  const workout = plannedWorkoutSchema.safeParse(row.workout);
  if (!workout.success) return { ok: false, error: "Uložený trénink má neplatný formát." };

  const [exercisesRes, setsRes] = await Promise.all([
    supabase.from("session_exercises").select(EXERCISE_COLUMNS).eq("session_id", row.id).order("sort_order"),
    supabase.from("session_sets").select(SET_COLUMNS).eq("session_id", row.id).order("completed_at"),
  ]);
  if (exercisesRes.error) return { ok: false, error: describeSessionError(exercisesRes.error) };
  if (setsRes.error) return { ok: false, error: describeSessionError(setsRes.error) };

  // Catalog exercises the workout points to. Links lost (catalog emptied, or workouts from
  // before the catalog) are found again by name, so the protocol still carries exercise_id.
  const { data: catalogRows, error: catalogError } = await supabase
    .from("exercises")
    .select("id, code, name, aliases")
    .limit(2000);
  if (catalogError) return { ok: false, error: describeSessionError(catalogError) };
  const catalog = (catalogRows ?? []).map((r) => ({ ...r, aliases: (r.aliases ?? []) as string[] }));
  const refs = new Map<string, ExerciseRef>(catalog.map((r) => [r.id, { id: r.id, code: r.code, name: r.name }]));
  const ref = (id: string | null, name?: string | null): ExerciseRef | null => {
    if (id && refs.has(id)) return refs.get(id)!;
    const found = name ? matchByName(catalog, name) : undefined;
    return found ? { id: found.id, code: found.code, name: found.name } : null;
  };

  const exercises: SessionExercise[] = [];
  for (const ex of exercisesRes.data ?? []) {
    const added = ex.plan_index === null;
    const addedPlan = added && ex.added_plan ? plannedExerciseSchema.safeParse(ex.added_plan) : null;
    const planned = added ? (addedPlan?.success ? addedPlan.data : undefined) : workout.data.exercises[ex.plan_index];
    if (!planned) continue;
    // Show the name the workout started with (catalog name), not the trainer's spelling.
    const original = { ...planned, name: ex.name };
    const replacement = ex.replacement ? plannedExerciseSchema.safeParse(ex.replacement) : null;
    const replacementPlan = replacement?.success && replacement.data.type === original.type ? replacement.data : null;
    const adjusted = ex.adjusted_plan ? plannedExerciseSchema.safeParse(ex.adjusted_plan) : null;
    const adjustedPlan =
      adjusted?.success && adjusted.data.type === original.type ? { ...adjusted.data, name: ex.name } : null;
    exercises.push({
      id: ex.id,
      planIndex: ex.plan_index,
      added,
      sortOrder: ex.sort_order,
      // null = as planned, "" = split in the gym, "A" = joined in the gym.
      group: ex.superset === null ? (planned.type === "strength" ? (planned.group ?? null) : null) : ex.superset || null,
      plan: replacementPlan ?? adjustedPlan ?? original,
      original,
      exercise: ref(ex.exercise_id, ex.name),
      replacedWith: ex.replaced_with,
      replacedExercise: ex.replaced_with ? ref(ex.replaced_exercise_id, ex.replaced_with) : null,
      replacement: replacementPlan,
      adjusted: adjustedPlan,
      skipped: ex.skipped,
      skipReason: (SKIP_REASONS as readonly string[]).includes(ex.skip_reason ?? "") ? (ex.skip_reason as SkipReason) : null,
      skipNote: ex.skip_note,
      pain: ex.pain ?? null,
      notes: ex.notes,
      cardio: {
        durationMin: num(ex.duration_min),
        distanceKm: num(ex.distance_km),
        avgHr: num(ex.avg_hr),
        maxHr: num(ex.max_hr),
        doneAt: ex.cardio_done_at,
      },
    });
  }

  const sets: SessionSet[] = (setsRes.data ?? []).map((s) => ({
    id: s.id,
    exerciseId: s.exercise_id,
    plannedIndex: s.planned_index,
    kind: s.kind as SetKind,
    reps: num(s.reps),
    durationS: num(s.duration_s),
    weightKg: num(s.weight_kg),
    rpe: num(s.rpe),
    note: s.note,
    completedAt: s.completed_at,
    skipped: s.skipped ?? false,
    skipReason: (SKIP_REASONS as readonly string[]).includes(s.skip_reason ?? "") ? (s.skip_reason as SkipReason) : null,
    issues: ((s.issues ?? []) as string[]).filter((i): i is SetIssue => (SET_ISSUES as readonly string[]).includes(i)),
  }));

  return {
    ok: true,
    value: {
      id: row.id,
      plannedWorkoutId: row.planned_workout_id,
      title: row.title,
      workout: workout.data,
      status: row.status as WorkoutSession["status"],
      startedAt: row.started_at,
      finishedAt: row.finished_at,
      checkin: row.checkin as CheckIn,
      sessionRpe: num(row.session_rpe),
      notes: row.notes,
      exercises,
      sets,
    },
  };
}

/** The workout that is running right now, if any. */
export function getActiveSession() {
  return loadSession(null);
}

export function getSession(id: string) {
  return loadSession(id);
}

export type FinishedSession = { id: string; title: string; startedAt: string; finishedAt: string };

/** Finished workouts, newest first (history list). */
export async function getFinishedSessions(
  limit = 50,
  range?: { from?: string; to?: string },
): Promise<Result<FinishedSession[]>> {
  const { supabase } = await db();
  let query = supabase
    .from("workout_sessions")
    .select("id, title, started_at, finished_at")
    .eq("status", "done");
  if (range?.from) query = query.gte("started_at", range.from);
  if (range?.to) query = query.lt("started_at", range.to);
  const { data, error } = await query.order("started_at", { ascending: false }).limit(limit);
  if (error) return { ok: false, error: describeSessionError(error) };
  return {
    ok: true,
    value: (data ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      startedAt: r.started_at,
      finishedAt: r.finished_at ?? r.started_at,
    })),
  };
}

/** Finished workouts started before `before`, newest first, for comparisons in the summary. */
export async function getPastSessions(before: string, limit = 200): Promise<Result<PastSession[]>> {
  const { supabase } = await db();
  const { data, error } = await supabase
    .from("workout_sessions")
    .select("id, title, started_at, finished_at, session_rpe")
    .eq("status", "done")
    .lt("started_at", before)
    .order("started_at", { ascending: false })
    .limit(limit);
  if (error) return { ok: false, error: describeSessionError(error) };
  return {
    ok: true,
    value: (data ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      startedAt: r.started_at,
      finishedAt: r.finished_at ?? r.started_at,
      sessionRpe: r.session_rpe === null ? null : Number(r.session_rpe),
    })),
  };
}

/** Calendar days (Prague) between the previous finished workout and this one; null = first workout. */
export async function getDaysSinceLast(session: WorkoutSession): Promise<Result<number | null>> {
  const { supabase } = await db();
  const { data, error } = await supabase
    .from("workout_sessions")
    .select("started_at")
    .eq("status", "done")
    .neq("id", session.id)
    .lt("started_at", session.startedAt)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return { ok: false, error: describeSessionError(error) };
  if (!data) return { ok: true, value: null };
  const day = (iso: string) =>
    Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" }).format(new Date(iso)));
  return { ok: true, value: Math.round((day(session.startedAt) - day(data.started_at)) / 86_400_000) };
}

export type SessionStats = { lastFinishedAt: string | null; thisMonth: number };

/** Numbers for the home screen: last finished workout and workouts this month (Prague time). */
export async function getSessionStats(): Promise<Result<SessionStats>> {
  const { supabase } = await db();

  const now = new Date();
  const [year, month] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit" })
    .format(now)
    .split("-");
  // Start of the month at midnight Prague time; the 1st is never on a DST switch, so the offset is stable that day.
  const monthStart = new Date(`${year}-${month}-01T00:00:00${pragueOffset(new Date(`${year}-${month}-01T12:00:00Z`))}`);

  const [lastRes, countRes] = await Promise.all([
    supabase
      .from("workout_sessions")
      .select("finished_at")
      .eq("status", "done")
      .order("finished_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("workout_sessions")
      .select("id", { count: "exact", head: true })
      .eq("status", "done")
      .gte("started_at", monthStart.toISOString()),
  ]);
  if (lastRes.error) return { ok: false, error: describeSessionError(lastRes.error) };
  if (countRes.error) return { ok: false, error: describeSessionError(countRes.error) };

  return { ok: true, value: { lastFinishedAt: lastRes.data?.finished_at ?? null, thisMonth: countRes.count ?? 0 } };
}

/** "+01:00" / "+02:00" for Prague at the given moment. */
function pragueOffset(date: Date) {
  const part = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Prague", timeZoneName: "longOffset" })
    .formatToParts(date)
    .find((p) => p.type === "timeZoneName")?.value;
  const match = part?.match(/GMT([+-]\d{2}:\d{2})/);
  return match ? match[1] : "+01:00";
}

export type CoachReview = { text: string; writtenAt: string | null };

/** The coach's evaluation of a workout; null when there is none (or the column is not there yet). */
export async function getCoachReview(id: string): Promise<CoachReview | null> {
  const { supabase } = await db();
  const { data, error } = await supabase
    .from("workout_sessions")
    .select("coach_review, coach_review_at")
    .eq("id", id)
    .maybeSingle();
  if (error || !data?.coach_review) return null;
  return { text: data.coach_review, writtenAt: data.coach_review_at };
}
