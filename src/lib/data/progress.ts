import "server-only";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ProgressSet } from "@/lib/progress/stats";
import { describeSessionError } from "./workout-sessions";

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

/** Supabase returns at most 1000 rows per request by default, so read in pages. */
const PAGE = 1000;

type Embedded<T> = T | T[] | null;
const one = <T,>(v: Embedded<T>): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

type SetRow = {
  session_id: string;
  kind: string;
  reps: number | null;
  duration_s: number | null;
  weight_kg: number | string | null;
  exercise: Embedded<{ name: string; replaced_with: string | null; type: string; skipped: boolean }>;
  session: Embedded<{ started_at: string; status: string }>;
};

/** All logged strength sets of finished workouts (no skipped or cardio exercises). */
export async function getProgressSets(): Promise<Result<ProgressSet[]>> {
  await requireUser();
  const supabase = await createClient();

  const out: ProgressSet[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("session_sets")
      .select(
        "session_id, kind, reps, duration_s, weight_kg, completed_at, " +
          "exercise:session_exercises!session_sets_exercise_id_fkey!inner(name, replaced_with, type, skipped), " +
          "session:workout_sessions!session_sets_session_id_fkey!inner(started_at, status)",
      )
      .eq("session.status", "done")
      .eq("exercise.type", "strength")
      .order("completed_at")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) return { ok: false, error: describeSessionError(error) };

    for (const row of (data ?? []) as unknown as SetRow[]) {
      const ex = one(row.exercise);
      const session = one(row.session);
      if (!ex || !session) continue;
      out.push({
        sessionId: row.session_id,
        startedAt: session.started_at,
        exercise: (ex.replaced_with?.trim() || ex.name).trim(),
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
