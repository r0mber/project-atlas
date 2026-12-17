import { estimate1rm } from "@/lib/progress/stats";
import type { CatalogExercise } from "@/lib/exercises/catalog";
import { sessionExerciseKey } from "./last-time";
import type { SessionExercise, SessionSet } from "./types";

/** Shared between server (data layer, protocol) and client (workout mode). */

/** What a set beat: the heaviest weight for at least as many reps, or the best estimated 1RM. */
export type RecordKind = "weight" | "e1rm";

/** Best results of one exercise so far. */
export type Bests = {
  /** Heaviest weight lifted for exactly that many reps. */
  byReps: Record<number, number>;
  /** Best estimated 1RM (Epley, 1–12 reps). */
  e1rm: number | null;
};

/** Bests per exercise key (see exerciseKey). Only exercises done before are in it. */
export type RecordBook = Record<string, Bests>;

type Lift = { kind: string; reps: number | null; weightKg: number | null };

/** Counts only work sets with a weight and reps (no warm-ups, no body weight, no holds). */
const counts = (s: Lift): s is Lift & { reps: number; weightKg: number } =>
  s.kind !== "warmup" && (s.weightKg ?? 0) > 0 && (s.reps ?? 0) > 0;

export function addToBook(book: RecordBook, key: string, set: Lift) {
  if (!counts(set)) return;
  const bests = (book[key] ??= { byReps: {}, e1rm: null });
  bests.byReps[set.reps] = Math.max(bests.byReps[set.reps] ?? 0, set.weightKg);
  const e = estimate1rm(set.weightKg, set.reps);
  if (e !== null && (bests.e1rm === null || e > bests.e1rm)) bests.e1rm = e;
}

/**
 * Records this set sets against the bests so far. Nothing on an exercise done for the first time
 * (everything would be a record). Weight: heavier than anything before for this many reps or more.
 */
export function recordsOf(bests: Bests | undefined, set: Lift): RecordKind[] {
  if (!bests || !counts(set)) return [];
  const out: RecordKind[] = [];
  const heaviest = Math.max(
    0,
    ...Object.entries(bests.byReps)
      .filter(([reps]) => Number(reps) >= set.reps)
      .map(([, kg]) => kg),
  );
  if (set.weightKg > heaviest) out.push("weight");
  const e = estimate1rm(set.weightKg, set.reps);
  if (e !== null && bests.e1rm !== null && e > bests.e1rm + 0.01) out.push("e1rm");
  return out;
}

/**
 * Records of every set of a workout, in the order they were done, against the earlier
 * workouts (`history`) and the sets before it in this workout. Keyed by set id.
 */
export function sessionRecords(
  exercises: SessionExercise[],
  sets: SessionSet[],
  history: RecordBook,
  catalog: Pick<CatalogExercise, "code" | "name" | "aliases">[],
): Map<string, RecordKind[]> {
  const book: RecordBook = structuredClone(history);
  const keys = new Map(exercises.map((e) => [e.id, sessionExerciseKey(e, catalog)]));
  const out = new Map<string, RecordKind[]>();
  for (const set of [...sets].sort((a, b) => a.completedAt.localeCompare(b.completedAt))) {
    const key = keys.get(set.exerciseId);
    if (!key || set.skipped) continue;
    // Only exercises done in an earlier workout can set records.
    if (history[key]) {
      const found = recordsOf(book[key], set);
      if (found.length) out.set(set.id, found);
    }
    addToBook(book, key, set);
  }
  return out;
}

export const RECORD_LABEL: Record<RecordKind, string> = {
  weight: "nejvyšší váha na tolik opakování",
  e1rm: "nejlepší odhad maxima",
};
