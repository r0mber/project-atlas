import type { SmoothedPoint } from "@/lib/progress/body";
import { addDays, daysBetween, pragueDay } from "@/lib/progress/dates";
import { estimate1rm, type MetricKey, type ProgressSet } from "@/lib/progress/stats";
import { fmtGoalNum, targetLabel, type Goal } from "./schema";

/**
 * How far the athlete is from a goal, computed from the app's data. Pure, usable on server and client.
 *
 * - Strength goals: the current value is the best of the last 12 weeks; the goal is met by a workout
 *   from the day the goal was created on.
 * - Body weight and waist: smoothed trend, never one reading; counted from the day the goal was created.
 * - Workouts: finished workouts from `since` (up to `due`, when set).
 */

/** Window for the "current" value of strength goals. */
export const RECENT_DAYS = 84;

export type GoalData = {
  /** Strength sets of finished workouts (with RPE). */
  sets: ProgressSet[];
  /** Body weight with the smoothed trend, oldest first. */
  weights: SmoothedPoint[];
  /** Waist with the smoothed trend, oldest first. */
  waist: SmoothedPoint[];
  /** Prague days of finished workouts. */
  workoutDays: string[];
  today: string;
};

export type GoalProgress = {
  /** Current value in the goal's unit (kg, reps, cm, workouts); null = no data yet or manual. */
  value: number | null;
  /** "92,5 kg", "5×3×80 kg", "86,4 cm", "12 tréninků"; "–" with no data. */
  valueLabel: string;
  targetLabel: string;
  /** 0–1 for the progress bar; null = manual goal. */
  fraction: number | null;
  /** First day the goal was met (from the day it was created); null = not yet. */
  metOn: string | null;
  /** Days left to the deadline (negative = past); null = no deadline. */
  daysLeft: number | null;
  /** Waist above the limit. */
  over?: boolean;
  /** Line in the exercise chart: which metric and value. */
  chart?: { metric: MetricKey; value: number };
};

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const work = (s: ProgressSet) => s.kind !== "warmup";

/** Sets of one exercise grouped by workout, oldest first. */
function byWorkout(sets: ProgressSet[], code: string) {
  const map = new Map<string, { day: string; sets: ProgressSet[] }>();
  for (const s of sets) {
    if (s.code !== code || !work(s)) continue;
    const entry = map.get(s.sessionId) ?? { day: pragueDay(s.startedAt), sets: [] };
    entry.sets.push(s);
    map.set(s.sessionId, entry);
  }
  return [...map.values()].sort((a, b) => a.day.localeCompare(b.day));
}

/** Per workout value, the best one of the recent window and the first workout meeting the target. */
function strength(
  workouts: { day: string; sets: ProgressSet[] }[],
  valueOf: (sets: ProgressSet[]) => number | null,
  met: (sets: ProgressSet[]) => boolean,
  from: string,
  today: string,
) {
  const recentFrom = addDays(today, -RECENT_DAYS);
  let best: number | null = null;
  let latest: number | null = null;
  let metOn: string | null = null;
  for (const w of workouts) {
    const v = valueOf(w.sets);
    if (v !== null) {
      latest = v;
      if (w.day >= recentFrom && (best === null || v > best)) best = v;
    }
    if (!metOn && w.day >= from && met(w.sets)) metOn = w.day;
  }
  return { value: best ?? latest, metOn };
}

/** Trend on a day: the last point on or before it, else the first one after. */
function trendAt(points: SmoothedPoint[], day: string) {
  const before = [...points].reverse().find((p) => p.day <= day);
  return (before ?? points[0])?.trend ?? null;
}

export function evaluateGoal(goal: Goal, data: GoalData): GoalProgress {
  const { today } = data;
  const from = goal.created_day;
  const base = {
    targetLabel: targetLabel(goal),
    daysLeft: goal.due ? daysBetween(today, goal.due) : null,
  };

  switch (goal.type) {
    case "e1rm": {
      const target = goal.target.kg;
      const e1 = (sets: ProgressSet[]) => {
        const values = sets
          .map((s) => (s.weightKg && s.reps ? estimate1rm(s.weightKg, s.reps) : null))
          .filter((v): v is number => v !== null);
        return values.length ? Math.max(...values) : null;
      };
      const r = strength(byWorkout(data.sets, goal.exercise_id), e1, (s) => (e1(s) ?? 0) >= target, from, today);
      return {
        ...base,
        value: r.value,
        valueLabel: r.value === null ? "–" : `${fmtGoalNum(Math.round(r.value * 2) / 2)} kg`,
        fraction: r.value === null ? 0 : clamp(r.value / target),
        metOn: r.metOn,
        chart: { metric: "e1rm", value: target },
      };
    }

    case "sets_reps_weight": {
      const t = goal.target;
      const qualifies = (s: ProgressSet) =>
        (s.reps ?? 0) >= t.reps && (t.rpe_max === undefined || (s.rpe != null && s.rpe <= t.rpe_max));
      // Heaviest weight done for the full number of sets (the n-th heaviest qualifying set).
      const weightFor = (sets: ProgressSet[]) => {
        const weights = sets.filter(qualifies).map((s) => s.weightKg ?? 0).sort((a, b) => b - a);
        return weights.length >= t.sets ? weights[t.sets - 1] : null;
      };
      const count = (sets: ProgressSet[]) => sets.filter((s) => qualifies(s) && (s.weightKg ?? 0) >= t.kg).length;
      const workouts = byWorkout(data.sets, goal.exercise_id);
      const met = (sets: ProgressSet[]) => count(sets) >= t.sets;

      if (t.kg <= 0) {
        // No weight: count qualifying sets in one workout.
        const r = strength(workouts, (s) => count(s), met, from, today);
        return {
          ...base,
          value: r.value,
          valueLabel: r.value === null ? "–" : `${Math.min(r.value, t.sets)}×${t.reps}`,
          fraction: r.value === null ? 0 : clamp(r.value / t.sets),
          metOn: r.metOn,
        };
      }
      const r = strength(workouts, weightFor, met, from, today);
      return {
        ...base,
        value: r.value,
        valueLabel: r.value === null ? "–" : `${t.sets}×${t.reps}×${fmtGoalNum(r.value)} kg`,
        fraction: r.value === null ? 0 : clamp(r.value / t.kg),
        metOn: r.metOn,
        chart: { metric: "kg", value: t.kg },
      };
    }

    case "reps": {
      const t = goal.target;
      const reps = (sets: ProgressSet[]) => {
        const r = sets.filter((s) => !t.kg || (s.weightKg ?? 0) >= t.kg).map((s) => s.reps ?? 0);
        return r.length && Math.max(...r) > 0 ? Math.max(...r) : null;
      };
      const r = strength(byWorkout(data.sets, goal.exercise_id), reps, (s) => (reps(s) ?? 0) >= t.reps, from, today);
      return {
        ...base,
        value: r.value,
        valueLabel: r.value === null ? "–" : `${r.value} op.`,
        fraction: r.value === null ? 0 : clamp(r.value / t.reps),
        metOn: r.metOn,
        chart: t.kg ? undefined : { metric: "reps", value: t.reps },
      };
    }

    case "body_weight": {
      const t = goal.target;
      const points = data.weights;
      const current = points.at(-1)?.trend ?? null;
      const start = trendAt(points, from);
      const reached = (v: number) => (t.direction === "up" ? v >= t.kg : v <= t.kg);
      const metOn = points.find((p) => p.day >= from && reached(p.trend))?.day ?? null;
      let fraction = 0;
      if (current !== null && start !== null) {
        if (reached(start)) fraction = reached(current) ? 1 : 0;
        else fraction = clamp((current - start) / (t.kg - start));
      }
      return {
        ...base,
        value: current,
        valueLabel: current === null ? "–" : `${fmtGoalNum(Math.round(current * 10) / 10)} kg`,
        fraction,
        metOn,
      };
    }

    case "waist_cm": {
      const max = goal.target.max_cm;
      const points = data.waist;
      const current = points.at(-1)?.trend ?? null;
      const start = trendAt(points, from);
      const since = points.filter((p) => p.day >= from);
      let metOn: string | null = null;
      let fraction = 0;
      if (start !== null && start > max) {
        // Above the limit when the goal was set: met once the trend gets under it.
        metOn = since.find((p) => p.trend <= max)?.day ?? null;
        fraction = current === null ? 0 : clamp((start - current) / (start - max));
      } else {
        // A limit to stay under: met at the deadline if the trend never went over it.
        const exceeded = since.some((p) => p.trend > max);
        if (goal.due && goal.due < today && since.length && !exceeded) metOn = goal.due;
        fraction = current === null ? 0 : current <= max ? 1 : 0;
      }
      return {
        ...base,
        value: current,
        valueLabel: current === null ? "–" : `${fmtGoalNum(Math.round(current * 10) / 10)} cm`,
        fraction,
        metOn,
        over: current !== null && current > max,
      };
    }

    case "workouts_count": {
      const t = goal.target;
      const days = data.workoutDays.filter((d) => d >= t.since && (!goal.due || d <= goal.due)).sort();
      const n = days.length;
      return {
        ...base,
        value: n,
        valueLabel: `${n} ${n === 1 ? "trénink" : n >= 2 && n <= 4 ? "tréninky" : "tréninků"}`,
        fraction: clamp(n / t.count),
        metOn: n >= t.count ? days[t.count - 1] : null,
      };
    }

    case "manual":
      return { ...base, value: null, valueLabel: "", fraction: null, metOn: null };
  }
}

/** "zbývá 42 dní", "dnes", "termín prošel před 3 dny". */
export function daysLeftLabel(days: number | null) {
  if (days === null) return null;
  if (days === 0) return "termín dnes";
  if (days === 1) return "zbývá 1 den";
  if (days > 1) return `zbývá ${days} ${days < 5 ? "dny" : "dní"}`;
  const ago = -days;
  return `termín prošel před ${ago} ${ago === 1 ? "dnem" : "dny"}`;
}
