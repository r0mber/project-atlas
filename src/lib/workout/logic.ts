import type { PlannedSet, StrengthExercise } from "@/lib/schemas/plan";
import type { SessionExercise, SessionSet } from "./types";

/** Rest after a set when neither the set nor the exercise says otherwise. */
export const DEFAULT_REST_S = 90;

export function setsOf(sets: SessionSet[], exerciseId: string) {
  return sets.filter((s) => s.exerciseId === exerciseId);
}

/** Index of the first planned set that has not been logged yet, or null when all are done. */
export function nextPlannedIndex(ex: SessionExercise, sets: SessionSet[]): number | null {
  if (ex.plan.type !== "strength") return null;
  const done = new Set(setsOf(sets, ex.id).map((s) => s.plannedIndex));
  const index = ex.plan.sets.findIndex((_, i) => !done.has(i));
  return index === -1 ? null : index;
}

/** Nothing left to do on this exercise (all planned sets logged, cardio saved, or skipped). */
export function isFinished(ex: SessionExercise, sets: SessionSet[]) {
  if (ex.skipped) return true;
  if (ex.plan.type === "cardio") return ex.cardio.doneAt !== null;
  return nextPlannedIndex(ex, sets) === null;
}

/** "done" / "partial" / "skipped" / "replaced", as in the protocol. */
export function exerciseStatus(ex: SessionExercise, sets: SessionSet[]) {
  if (ex.replacedWith) return "replaced" as const;
  if (ex.plan.type === "cardio") {
    if (ex.cardio.doneAt) return "done" as const;
    return "skipped" as const;
  }
  const logged = setsOf(sets, ex.id).length;
  if (logged === 0) return "skipped" as const;
  return nextPlannedIndex(ex, sets) === null ? ("done" as const) : ("partial" as const);
}

export function plannedSet(ex: SessionExercise, index: number | null): PlannedSet | null {
  if (ex.plan.type !== "strength" || index === null) return null;
  return ex.plan.sets[index] ?? null;
}

/** Rest in seconds after a set: set.rest_s, then exercise.rest_s, then the default. */
export function restAfter(ex: SessionExercise, plannedIndex: number | null) {
  if (ex.plan.type !== "strength") return 0;
  const set = plannedSet(ex, plannedIndex);
  return set?.rest_s ?? ex.plan.rest_s ?? DEFAULT_REST_S;
}

export type SetDraft = {
  reps: number | null;
  durationS: number | null;
  weightKg: number | null;
  rpe: number | null;
  note: string;
};

/**
 * Values to prefill for the next set. Starts from the plan; when the previous set
 * had the same planned weight but a different real weight, keeps the real one
 * (you changed the weight on set 1, set 2 starts there too).
 */
export function prefillDraft(ex: SessionExercise, sets: SessionSet[], plannedIndex: number | null): SetDraft {
  const plan = ex.plan as StrengthExercise;
  const logged = setsOf(sets, ex.id);
  const last = logged.at(-1);
  const target = plannedSet(ex, plannedIndex) ?? (last ? null : plan.sets.at(-1) ?? null);

  if (!target) {
    // Extra set after the plan: repeat the last logged set.
    return {
      reps: last?.reps ?? null,
      durationS: last?.durationS ?? null,
      weightKg: last?.weightKg ?? null,
      rpe: null,
      note: "",
    };
  }

  let weightKg = target.weight_kg ?? null;
  if (last && last.kind === target.kind) {
    const lastPlanned = plannedSet(ex, last.plannedIndex);
    if (lastPlanned && (lastPlanned.weight_kg ?? null) === weightKg && last.weightKg !== weightKg) {
      weightKg = last.weightKg;
    }
  }

  return {
    reps: target.duration_s !== undefined ? null : (target.reps ?? null),
    durationS: target.duration_s ?? null,
    weightKg,
    rpe: null,
    note: "",
  };
}

/**
 * Which exercise to show after a set was logged on `currentId`.
 * Supersets (same `group`) alternate: A1 → A2 → A1 …
 * Otherwise stay on the exercise until it is finished, then go to the next
 * unfinished one in the current order (wrapping around). Null = all done.
 */
export function pickNextExercise(
  exercises: SessionExercise[],
  sets: SessionSet[],
  currentId: string,
): string | null {
  const index = exercises.findIndex((e) => e.id === currentId);
  if (index === -1) return exercises.find((e) => !isFinished(e, sets))?.id ?? null;
  const current = exercises[index];

  const group = current.plan.type === "strength" ? current.plan.group : undefined;
  if (group) {
    for (let step = 1; step < exercises.length; step++) {
      const candidate = exercises[(index + step) % exercises.length];
      if (
        candidate.plan.type === "strength" &&
        candidate.plan.group === group &&
        !isFinished(candidate, sets)
      ) {
        return candidate.id;
      }
    }
  }

  if (!isFinished(current, sets)) return current.id;

  for (let step = 1; step < exercises.length; step++) {
    const candidate = exercises[(index + step) % exercises.length];
    if (!isFinished(candidate, sets)) return candidate.id;
  }
  return null;
}

/** Real rest after a set = time until the next set of the same exercise (null for the last one). */
export function actualRestAfter(sets: SessionSet[], setId: string): number | null {
  const set = sets.find((s) => s.id === setId);
  if (!set) return null;
  const own = setsOf(sets, set.exerciseId);
  const next = own[own.findIndex((s) => s.id === setId) + 1];
  if (!next) return null;
  const diff = (Date.parse(next.completedAt) - Date.parse(set.completedAt)) / 1000;
  return diff >= 0 ? Math.round(diff) : null;
}
