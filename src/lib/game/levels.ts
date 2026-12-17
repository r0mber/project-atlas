/**
 * Levels, titles and XP constants of the game (spec docs/features/19-gamifikace.md).
 * Pure, usable on server and client. Everything is recomputed from the workout history,
 * so changing a constant here re-scores the whole history.
 */

export const XP = {
  /** Finished workout of at least FULL_MIN minutes and FULL_SETS work sets, once a day. */
  base: 40,
  perSet: 4,
  maxSets: 30,
  /** × share of planned work sets done. */
  adherence: 40,
  perRecord: 20,
  maxRecords: 3,
  /** A record earns XP from this workout of the exercise on (4th). */
  recordFromWorkout: 4,
  /** Week bonus = perStreakWeek × streak length, at most maxStreak. */
  perStreakWeek: 10,
  maxStreak: 50,
  /** Cardio: one work set per this many minutes. */
  cardioMinPerSet: 5,
} as const;

export const FULL_MIN = 20;
export const FULL_SETS = 6;
export const DEFAULT_WEEKLY_TARGET = 2;
/** Pause weeks allowed within the last PAUSE_WINDOW weeks. */
export const MAX_PAUSES = 4;
export const PAUSE_WINDOW = 12;

/** XP needed to get from level L to L+1. */
export const xpForLevel = (level: number) => 200 + 150 * level;

/** Total XP at which a level starts (level 1 = 0). */
export const xpAtLevel = (level: number) => 75 * level * level + 125 * level - 200;

export const TITLES = [
  { from: 1, title: "Začátečník" },
  { from: 5, title: "Amatér" },
  { from: 10, title: "Pokročilý" },
  { from: 15, title: "Sportovec" },
  { from: 20, title: "Elita" },
  { from: 30, title: "Legenda" },
] as const;

export function titleOf(level: number) {
  let title: string = TITLES[0].title;
  for (const t of TITLES) if (level >= t.from) title = t.title;
  return title;
}

export type LevelInfo = {
  level: number;
  title: string;
  totalXp: number;
  /** XP gained inside the current level. */
  intoLevel: number;
  /** XP the current level takes in total. */
  levelSize: number;
};

export function levelOf(totalXp: number): LevelInfo {
  let level = 1;
  while (xpAtLevel(level + 1) <= totalXp) level++;
  return {
    level,
    title: titleOf(level),
    totalXp,
    intoLevel: totalXp - xpAtLevel(level),
    levelSize: xpForLevel(level),
  };
}

/** Level of a muscle group from its work sets: floor(sqrt(sets / 10)). */
export const groupLevel = (sets: number) => Math.floor(Math.sqrt(sets / 10));

/** Work sets a muscle group needs for a level. */
export const groupSetsAt = (level: number) => level * level * 10;
