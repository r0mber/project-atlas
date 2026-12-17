import { addDays, monthOf, pragueDay, weekStart } from "./dates";
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/exercises/catalog";
import { exerciseMode, groupByExercise, sessionPoints, type ProgressSet } from "./stats";

/** Numbers for the home dashboard. Pure, usable on server and client. */

export type GroupCount = { group: MuscleGroup | "other"; label: string; sets: number };

export type DashboardStats = {
  workoutsThisWeek: number;
  workoutsLastWeek: number;
  setsThisWeek: number;
  setsLastWeek: number;
  /** kg × reps of all work sets this week. */
  tonnageThisWeek: number;
  /** New bests (any metric) on an exercise in a workout this calendar month. */
  recordsThisMonth: number;
  /** The latest of those, e.g. "Bench press 92,5 kg × 3". */
  latestRecord: { exercise: string; weightKg: number | null; reps: number | null; durationS: number | null } | null;
  /** Work sets per muscle group over the last `groupDays` days, most first. */
  groups: GroupCount[];
  groupDays: number;
  /** Most trained weighted exercise: its estimated 1RM per workout (oldest first). */
  highlight: {
    key: string;
    code: string | null;
    name: string;
    points: { day: string; value: number }[];
    /** Change against the last workout before 28 days ago (or the first one). */
    change: number | null;
  } | null;
};

const isWork = (s: ProgressSet) => s.kind !== "warmup";

export function dashboardStats(
  sets: ProgressSet[],
  workoutDays: string[],
  groupOf: (code: string) => MuscleGroup | undefined,
  today: string,
  groupDays = 30,
): DashboardStats {
  const thisWeek = weekStart(today);
  const lastWeek = addDays(thisWeek, -7);
  const weekOf = (day: string) => (day >= thisWeek ? 0 : day >= lastWeek ? 1 : 2);

  const workoutsThisWeek = workoutDays.filter((d) => d >= thisWeek && d <= today).length;
  const workoutsLastWeek = workoutDays.filter((d) => d >= lastWeek && d < thisWeek).length;

  let setsThisWeek = 0;
  let setsLastWeek = 0;
  let tonnageThisWeek = 0;
  const groupFrom = addDays(today, -(groupDays - 1));
  const groupCounts = new Map<MuscleGroup | "other", number>();

  for (const s of sets) {
    if (!isWork(s)) continue;
    const day = pragueDay(s.startedAt);
    const w = weekOf(day);
    if (w === 0) {
      setsThisWeek += 1;
      tonnageThisWeek += (s.weightKg ?? 0) * (s.reps ?? 0);
    } else if (w === 1) setsLastWeek += 1;

    if (day >= groupFrom) {
      const group = (s.code && groupOf(s.code)) || "other";
      if (group !== "cardio") groupCounts.set(group, (groupCounts.get(group) ?? 0) + 1);
    }
  }

  const groups = [...groupCounts]
    .map(([group, count]) => ({
      group,
      label: group === "other" ? "Nezařazené" : MUSCLE_GROUPS[group],
      sets: count,
    }))
    .sort((a, b) => b.sets - a.sets);

  // Records this month and the most trained weighted exercise.
  const month = monthOf(today);
  let recordsThisMonth = 0;
  let latestRecord: DashboardStats["latestRecord"] = null;
  let latestRecordDay = "";
  let highlight: DashboardStats["highlight"] = null;

  for (const [key, list] of groupByExercise(sets)) {
    const mode = exerciseMode(list);
    const points = sessionPoints(list, mode);
    const name = list[list.length - 1].exercise;
    for (const p of points) {
      if (!p.records.length || monthOf(p.day) !== month) continue;
      recordsThisMonth += 1;
      if (p.day >= latestRecordDay) {
        latestRecordDay = p.day;
        latestRecord = { exercise: name, ...(p.top ?? { weightKg: null, reps: null, durationS: null }) };
      }
    }

    if (mode !== "weight") continue;
    const e1 = points.filter((p) => p.values.e1rm !== undefined).map((p) => ({ day: p.day, value: p.values.e1rm! }));
    if (!e1.length || (highlight && highlight.points.length >= e1.length)) continue;
    const cutoff = addDays(today, -28);
    const base = [...e1].reverse().find((p) => p.day < cutoff) ?? e1[0];
    const last = e1[e1.length - 1];
    highlight = {
      key,
      code: list[list.length - 1].code,
      name,
      points: e1.slice(-10),
      change: e1.length > 1 ? last.value - base.value : null,
    };
  }

  return {
    workoutsThisWeek,
    workoutsLastWeek,
    setsThisWeek,
    setsLastWeek,
    tonnageThisWeek,
    recordsThisMonth,
    latestRecord,
    groups,
    groupDays,
    highlight,
  };
}
