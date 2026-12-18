import { addDays, pragueDay, todayKey } from "./dates";
import type { SmoothedPoint } from "./body";
import { estimate1rm, type ProgressSet } from "./stats";

/**
 * Strength level vs body weight (US44). Pure, usable on server and client.
 * Ratio = best estimated 1RM (Epley, sets up to 12 reps) of the last WINDOW_DAYS ÷ body weight trend.
 */

export const TIERS = ["Začátečník", "Mírně pokročilý", "Pokročilý", "Expert", "Elita"] as const;
export type TierIndex = 0 | 1 | 2 | 3 | 4;

/**
 * Main barbell lifts by catalog code with the ratio at which each next tier starts
 * (Mírně pokročilý, Pokročilý, Expert, Elita). Rounded from common strength tables for men.
 */
export const STANDARDS: { code: string; label: string; starts: [number, number, number, number] }[] = [
  { code: "mrtvy-tah", label: "Mrtvý tah", starts: [1.0, 1.5, 2.0, 2.75] },
  { code: "drep-velka-cinka", label: "Dřep", starts: [0.75, 1.25, 1.75, 2.5] },
  { code: "bench-press", label: "Bench press", starts: [0.5, 1.0, 1.5, 2.0] },
  { code: "pritahy-velke-cinky", label: "Přítah", starts: [0.5, 0.75, 1.0, 1.5] },
  { code: "tlak-nad-hlavu-stoj", label: "Tlak nad hlavu", starts: [0.4, 0.6, 0.85, 1.1] },
];

/** Best lift counts for this many days, so one old peak doesn't hold the level forever. */
export const WINDOW_DAYS = 90;
/** Trend compares with the level this many days ago. */
export const TREND_DAYS = 90;

export type LiftLevel = {
  code: string;
  label: string;
  /** Best e1RM in the window, null when not done recently. */
  e1rm: number | null;
  ratio: number | null;
  tier: TierIndex | null;
  /** 0–1 progress inside the current tier (1 at Elita). */
  progress: number;
  /** Weight (e1RM, rounded up to 2.5 kg) where the next tier starts, null at Elita. */
  nextKg: number | null;
  /** Ratio change against TREND_DAYS ago, null without data then. */
  trend: number | null;
  /** Last day the lift was done at all (any time). */
  lastDay: string | null;
};

export type StrengthLevels = {
  bodyWeight: number | null;
  lifts: LiftLevel[];
  /** Average position over lifts with a level, as a tier. */
  overall: TierIndex | null;
  /** Change of the summed ratios of lifts that have both values. */
  overallTrend: number | null;
};

/** Smoothed body weight on a day (last reading on or before it). */
function weightOn(points: SmoothedPoint[], day: string): number | null {
  let w: number | null = null;
  for (const p of points) {
    if (p.day > day) break;
    w = p.trend;
  }
  return w;
}

function bestE1rm(sets: ProgressSet[], from: string, to: string): number | null {
  let best: number | null = null;
  for (const s of sets) {
    if (s.kind === "warmup") continue;
    const day = pragueDay(s.startedAt);
    if (day < from || day > to) continue;
    const e = estimate1rm(s.weightKg ?? 0, s.reps ?? 0);
    if (e !== null && (best === null || e > best)) best = e;
  }
  return best;
}

/** Tier and position inside it for a ratio. */
export function tierOf(ratio: number, starts: readonly number[]): { tier: TierIndex; progress: number } {
  const bounds = [0, ...starts, starts[3] * 1.25];
  let i = 0;
  while (i < 4 && ratio >= bounds[i + 1]) i++;
  const progress = Math.max(0, Math.min(1, (ratio - bounds[i]) / (bounds[i + 1] - bounds[i])));
  return { tier: i as TierIndex, progress };
}

export function strengthLevels(sets: ProgressSet[], weights: SmoothedPoint[], today = todayKey()): StrengthLevels {
  const bodyWeight = weightOn(weights, today);
  const past = addDays(today, -TREND_DAYS);
  const pastWeight = weightOn(weights, past);
  let positions = 0;
  let counted = 0;
  let sumNow = 0;
  let sumPast = 0;
  let trendCount = 0;

  const lifts = STANDARDS.map((std): LiftLevel => {
    const mine = sets.filter((s) => s.code === std.code);
    const lastDay = mine.length ? pragueDay(mine[mine.length - 1].startedAt) : null;
    const e1rm = bestE1rm(mine, addDays(today, -WINDOW_DAYS), today);
    if (e1rm === null || !bodyWeight) {
      return { code: std.code, label: std.label, e1rm, ratio: null, tier: null, progress: 0, nextKg: null, trend: null, lastDay };
    }
    const ratio = e1rm / bodyWeight;
    const { tier, progress } = tierOf(ratio, std.starts);
    positions += tier + progress;
    counted++;
    const nextStart = tier < 4 ? std.starts[tier as 0 | 1 | 2 | 3] : null;
    const nextKg = nextStart !== null ? Math.ceil((nextStart * bodyWeight) / 2.5) * 2.5 : null;
    const pastE1rm = pastWeight ? bestE1rm(mine, addDays(past, -WINDOW_DAYS), past) : null;
    const trend = pastE1rm !== null && pastWeight ? ratio - pastE1rm / pastWeight : null;
    if (trend !== null) {
      sumNow += ratio;
      sumPast += ratio - trend;
      trendCount++;
    }
    return { code: std.code, label: std.label, e1rm, ratio, tier, progress, nextKg, trend, lastDay };
  });

  return {
    bodyWeight,
    lifts,
    overall: counted ? (Math.min(4, Math.floor(positions / counted)) as TierIndex) : null,
    overallTrend: trendCount ? sumNow - sumPast : null,
  };
}
