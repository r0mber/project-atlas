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
  "id, plan_index, sort_order, type, name, replaced_with, skipped, notes, duration_min, distance_km, avg_hr, max_hr, cardio_done_at, exercise_id, replaced_exercise_id, replacement, skip_reason, skip_note, pain, added_plan, superset, adjusted_plan, challenge_revealed_at, challenge_manual";
const SET_COLUMNS =
  "id, exercise_id, planned_index, kind, reps, duration_s, weight_kg, rpe, note, completed_at, skipped, skip_reason, issues";

const num = (value: unknown) => (value === null || value === undefined ? null : Number(value));

type SessionRow = {
  id: string;
  planned_workout_id: string | null;
  title: string;
  workout: unknown;
  status: string;
  started_at: string;
  finished_at: string | null;
  checkin: unknown;
  session_rpe: number | string | null;
  notes: string | null;
};
// Rows as Supabase returns them for EXERCISE_COLUMNS / SET_COLUMNS.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = Record<string, any>;
type CatalogRef = { id: string; code: string; name: string; aliases: string[] };

async function loadCatalogRefs(): Promise<Result<CatalogRef[]>> {
  const { supabase } = await db();
  // Catalog exercises the workout points to. Links lost (catalog emptied, or workouts from
  // before the catalog) are found again by name, so the protocol still carries exercise_id.
  const { data, error } = await supabase.from("exercises").select("id, code, name, aliases").limit(2000);
  if (error) return { ok: false, error: describeSessionError(error) };
  return { ok: true, value: (data ?? []).map((r) => ({ ...r, aliases: (r.aliases ?? []) as string[] })) };
}

/** Builds a WorkoutSession from its rows; null when the stored workout is not valid. */
function assembleSession(row: SessionRow, exerciseRows: AnyRow[], setRows: AnyRow[], catalog: CatalogRef[]) {
  const workout = plannedWorkoutSchema.safeParse(row.workout);
  if (!workout.success) return null;

  const refs = new Map<string, ExerciseRef>(catalog.map((r) => [r.id, { id: r.id, code: r.code, name: r.name }]));
  const ref = (id: string | null, name?: string | null): ExerciseRef | null => {
    if (id && refs.has(id)) return refs.get(id)!;
    const found = name ? matchByName(catalog, name) : undefined;
    return found ? { id: found.id, code: found.code, name: found.name } : null;
  };

  const exercises: SessionExercise[] = [];
  for (const ex of exerciseRows) {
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
      challenge: added ? null : (planned.challenge ?? null),
      challengeRevealedAt: ex.challenge_revealed_at ?? null,
      challengeManual: ex.challenge_manual ?? null,
    });
  }

  const sets: SessionSet[] = setRows.map((s) => ({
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

  const session: WorkoutSession = {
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
  };
  return session;
}

/** Loads a session with its exercises and sets. `id` null = the running one. */
async function loadSession(id: string | null): Promise<Result<WorkoutSession | null>> {
  const { supabase } = await db();

  let query = supabase.from("workout_sessions").select(SESSION_COLUMNS);
  query = id ? query.eq("id", id) : query.eq("status", "in_progress");
  const { data: row, error } = await query.maybeSingle();
  if (error) return { ok: false, error: describeSessionError(error) };
  if (!row) return { ok: true, value: null };

  const [exercisesRes, setsRes, catalog] = await Promise.all([
    supabase.from("session_exercises").select(EXERCISE_COLUMNS).eq("session_id", row.id).order("sort_order"),
    supabase.from("session_sets").select(SET_COLUMNS).eq("session_id", row.id).order("completed_at"),
    loadCatalogRefs(),
  ]);
  if (exercisesRes.error) return { ok: false, error: describeSessionError(exercisesRes.error) };
  if (setsRes.error) return { ok: false, error: describeSessionError(setsRes.error) };
  if (!catalog.ok) return catalog;

  const session = assembleSession(row as SessionRow, exercisesRes.data ?? [], setsRes.data ?? [], catalog.value);
  if (!session) return { ok: false, error: "Uložený trénink má neplatný formát." };
  return { ok: true, value: session };
}

const PAGE = 1000;

/** Reads every row of a query in pages of 1000 (Supabase's default limit). */
async function allRows(build: (from: number, to: number) => PromiseLike<{ data: AnyRow[] | null; error: { code?: string; message: string } | null }>): Promise<Result<AnyRow[]>> {
  const out: AnyRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) return { ok: false, error: describeSessionError(error) };
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return { ok: true, value: out };
}

/**
 * Every finished workout with its exercises and sets, oldest first.
 * Used by the game (XP, badges, attributes), which is always computed from the whole history.
 */
export async function getAllFinishedSessions(): Promise<Result<WorkoutSession[]>> {
  const { supabase } = await db();
  const [sessions, exercises, sets, catalog] = await Promise.all([
    allRows((a, b) =>
      supabase.from("workout_sessions").select(SESSION_COLUMNS).eq("status", "done").order("started_at").order("id").range(a, b),
    ),
    allRows((a, b) =>
      supabase
        .from("session_exercises")
        .select(`session_id, ${EXERCISE_COLUMNS}, session:workout_sessions!session_exercises_session_id_fkey!inner(status)`)
        .eq("session.status", "done")
        .order("session_id")
        .order("sort_order")
        .order("id")
        .range(a, b),
    ),
    allRows((a, b) =>
      supabase
        .from("session_sets")
        .select(`session_id, ${SET_COLUMNS}, session:workout_sessions!session_sets_session_id_fkey!inner(status)`)
        .eq("session.status", "done")
        .order("completed_at")
        .order("id")
        .range(a, b),
    ),
    loadCatalogRefs(),
  ]);
  if (!sessions.ok) return sessions;
  if (!exercises.ok) return exercises;
  if (!sets.ok) return sets;
  if (!catalog.ok) return catalog;

  const bySession = <T extends AnyRow>(rows: T[]) => {
    const map = new Map<string, T[]>();
    for (const r of rows) {
      const list = map.get(r.session_id);
      if (list) list.push(r);
      else map.set(r.session_id, [r]);
    }
    return map;
  };
  const exMap = bySession(exercises.value);
  const setMap = bySession(sets.value);
  const out: WorkoutSession[] = [];
  for (const row of sessions.value) {
    const exRows = (exMap.get(row.id) ?? []).sort((a, b) => a.sort_order - b.sort_order);
    const session = assembleSession(row as SessionRow, exRows, setMap.get(row.id) ?? [], catalog.value);
    if (session) out.push(session);
  }
  return { ok: true, value: out };
}

/** The workout that is running right now, if any. */
export function getActiveSession() {
  return loadSession(null);
}

export function getSession(id: string) {
  return loadSession(id);
}

export type FinishedSession = {
  id: string;
  title: string;
  startedAt: string;
  finishedAt: string;
  sessionRpe: number | null;
};

/** Finished workouts, newest first (history list). */
export async function getFinishedSessions(
  limit = 50,
  range?: { from?: string; to?: string },
): Promise<Result<FinishedSession[]>> {
  const { supabase } = await db();
  let query = supabase
    .from("workout_sessions")
    .select("id, title, started_at, finished_at, session_rpe")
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
      sessionRpe: r.session_rpe === null ? null : Number(r.session_rpe),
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
