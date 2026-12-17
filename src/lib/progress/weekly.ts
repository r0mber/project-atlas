import { addDays, pragueDay, todayKey, weekStart } from "./dates";
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/exercises/catalog";
import type { ProgressSet } from "./stats";

/** Work sets per muscle group per week. Pure, usable on server and client. */

export type GroupWeeks = {
  group: MuscleGroup | "other";
  label: string;
  /** Sets per week, oldest first; the last one is this week. */
  counts: number[];
};

export type WeeklySets = { weeks: string[]; groups: GroupWeeks[] };

/**
 * Counts only work sets: warm-ups and skipped sets are left out (skipped ones never reach ProgressSet).
 * Exercises are put in a group by their catalog code; ones not in the catalog go to "other".
 */
export function weeklySets(
  sets: ProgressSet[],
  groupOf: (code: string) => MuscleGroup | undefined,
  weeks = 4,
  today = todayKey(),
): WeeklySets {
  const thisWeek = weekStart(today);
  const starts = Array.from({ length: weeks }, (_, i) => addDays(thisWeek, -7 * (weeks - 1 - i)));
  const index = new Map(starts.map((s, i) => [s, i]));

  const counts = new Map<MuscleGroup | "other", number[]>();
  for (const s of sets) {
    if (s.kind === "warmup") continue;
    const w = index.get(weekStart(pragueDay(s.startedAt)));
    if (w === undefined) continue;
    const group = (s.code && groupOf(s.code)) || "other";
    if (group === "cardio") continue;
    const row = counts.get(group) ?? Array(weeks).fill(0);
    row[w] += 1;
    counts.set(group, row);
  }

  const order = [...(Object.keys(MUSCLE_GROUPS) as MuscleGroup[]), "other" as const];
  const groups = order
    .filter((g) => counts.has(g))
    .map((g) => ({ group: g, label: g === "other" ? "Nezařazené" : MUSCLE_GROUPS[g], counts: counts.get(g)! }));
  return { weeks: starts, groups };
}
