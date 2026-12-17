import type { PlannedSet, StrengthExercise } from "@/lib/schemas/plan";
import type { SessionExercise, SessionSet } from "./types";
import type { SetIssue } from "@/lib/schemas/protocol";

/** Rest after a set when neither the set nor the exercise says otherwise. */
export const DEFAULT_REST_S = 90;

/** All sets of an exercise, skipped planned sets included. */
export function setsOf(sets: SessionSet[], exerciseId: string) {
  return sets.filter((s) => s.exerciseId === exerciseId);
}

/** Sets that were actually done (skipped planned sets left out). */
export function doneSetsOf(sets: SessionSet[], exerciseId: string) {
  return sets.filter((s) => s.exerciseId === exerciseId && !s.skipped);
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
  const logged = doneSetsOf(sets, ex.id).length;
  if (logged === 0) return "skipped" as const;
  const anySkipped = setsOf(sets, ex.id).some((s) => s.skipped);
  return nextPlannedIndex(ex, sets) === null && !anySkipped ? ("done" as const) : ("partial" as const);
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
  issues: SetIssue[];
};

/**
 * Values to prefill for the next set. Starts from the plan; when the previous set
 * had the same planned weight but a different real weight, keeps the real one
 * (you changed the weight on set 1, set 2 starts there too).
 */
export function prefillDraft(ex: SessionExercise, sets: SessionSet[], plannedIndex: number | null): SetDraft {
  const plan = ex.plan as StrengthExercise;
  const logged = doneSetsOf(sets, ex.id);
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
      issues: [],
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
    issues: [],
  };
}

/**
 * Which exercise to show after a set was logged on `currentId`.
 * Supersets (same group) alternate: A1 → A2 → A1 …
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

  const group = current.group;
  if (group) {
    for (let step = 1; step < exercises.length; step++) {
      const candidate = exercises[(index + step) % exercises.length];
      if (candidate.group === group && !isFinished(candidate, sets)) {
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

/** Longest gap still counted as rest; anything longer is a forgotten tap, not a pause. */
const MAX_REST_S = 3600;

export type RestInfo = {
  /** Real pause in seconds until the next set or cardio of the workout, null for the last one. */
  restS: number | null;
  /** True when the next thing is another exercise (supersets of the same group count as one exercise). */
  toOtherExercise: boolean;
};

/**
 * Real rest after every logged set and finished cardio, keyed by set id (cardio: exercise id).
 * Everything is put on one timeline by completion time, so the rest after the last
 * set of an exercise is the pause before the next exercise.
 * Rest = from finishing one thing to finishing the next, minus the next one's own
 * length when it is known (holds like a plank, cardio). For sets on reps the time
 * of doing the next set stays in (usually 20–60 s), the app does not know when it started.
 */
export function restTimeline(exercises: SessionExercise[], sets: SessionSet[]): Map<string, RestInfo> {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const events = [
    ...sets.filter((s) => !s.skipped).map((s) => ({ id: s.id, exerciseId: s.exerciseId, at: Date.parse(s.completedAt), lengthS: s.durationS ?? 0 })),
    ...exercises
      .filter((e) => e.plan.type === "cardio" && e.cardio.doneAt)
      .map((e) => ({
        id: e.id,
        exerciseId: e.id,
        at: Date.parse(e.cardio.doneAt!),
        lengthS: (e.cardio.durationMin ?? 0) * 60,
      })),
  ].sort((a, b) => a.at - b.at);

  const groupOf = (exerciseId: string) => byId.get(exerciseId)?.group ?? null;

  const result = new Map<string, RestInfo>();
  events.forEach((event, i) => {
    const next = events[i + 1];
    if (!next) {
      result.set(event.id, { restS: null, toOtherExercise: false });
      return;
    }
    const gap = Math.round((next.at - event.at) / 1000 - next.lengthS);
    const group = groupOf(event.exerciseId);
    const sameExercise = next.exerciseId === event.exerciseId || (group !== null && group === groupOf(next.exerciseId));
    result.set(event.id, {
      restS: gap > MAX_REST_S ? null : Math.max(0, gap),
      toOtherExercise: !sameExercise,
    });
  });
  return result;
}

const average = (values: number[]) =>
  values.length ? Math.round(values.reduce((sum, v) => sum + v, 0) / values.length) : null;

/** Average rest between sets, between exercises, and the total in minutes. */
export function restSummary(timeline: Map<string, RestInfo>) {
  const all = [...timeline.values()].filter((r): r is RestInfo & { restS: number } => r.restS !== null);
  return {
    between_sets_avg_s: average(all.filter((r) => !r.toOtherExercise).map((r) => r.restS)),
    between_exercises_avg_s: average(all.filter((r) => r.toOtherExercise).map((r) => r.restS)),
    total_min: Math.round(all.reduce((sum, r) => sum + r.restS, 0) / 60),
  };
}

// --- Supersets joined / split in the gym -------------------------------------------

/** New superset letter per exercise id (null = not in a superset). Only changed exercises are listed. */
export type GroupChanges = Map<string, string | null>;

/** Anything with an id and a superset letter: workout exercises, or plan rows before the start. */
export type Grouped = { id: string; group: string | null };

/** First letter A–Z no exercise uses yet. */
function freeLetter(exercises: Grouped[]) {
  const used = new Set(exercises.map((e) => e.group));
  for (let c = 65; c <= 90; c++) {
    const letter = String.fromCharCode(c);
    if (!used.has(letter)) return letter;
  }
  return "Z";
}

/** True when the exercise at `index` and the one below it are in the same superset. */
export function linkedWithNext(exercises: Grouped[], index: number) {
  const a = exercises[index];
  const b = exercises[index + 1];
  return !!a?.group && !!b && a.group === b.group;
}

/**
 * Joins the exercise at `index` with the one below it into one superset (in the current order).
 * Both whole supersets merge when either already is in one.
 */
export function joinWithNext(exercises: Grouped[], index: number): GroupChanges {
  const a = exercises[index];
  const b = exercises[index + 1];
  const changes: GroupChanges = new Map();
  if (!a || !b || linkedWithNext(exercises, index)) return changes;
  const letter = a.group ?? b.group ?? freeLetter(exercises);
  for (const ex of exercises) {
    const inA = a.group !== null && ex.group === a.group;
    const inB = b.group !== null && ex.group === b.group;
    if ((ex.id === a.id || ex.id === b.id || inA || inB) && ex.group !== letter) changes.set(ex.id, letter);
  }
  if (a.group !== letter) changes.set(a.id, letter);
  if (b.group !== letter) changes.set(b.id, letter);
  return changes;
}

/**
 * Splits a superset between the exercise at `index` and the one below it.
 * Exercises of that superset above stay together, those below get a new letter;
 * an exercise left alone is no longer in a superset.
 */
export function splitAfter(exercises: Grouped[], index: number): GroupChanges {
  const changes: GroupChanges = new Map();
  if (!linkedWithNext(exercises, index)) return changes;
  const group = exercises[index].group;
  const members = exercises.map((e, i) => ({ e, i })).filter(({ e }) => e.group === group);
  const above = members.filter(({ i }) => i <= index);
  const below = members.filter(({ i }) => i > index);
  if (above.length === 1) changes.set(above[0].e.id, null);
  if (below.length === 1) changes.set(below[0].e.id, null);
  else {
    const letter = freeLetter(exercises);
    for (const { e } of below) changes.set(e.id, letter);
  }
  return changes;
}
