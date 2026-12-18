/**
 * Readiness score (US46): "how ready am I today", 0–100.
 *
 * Rules agreed with Roman:
 * - Every reading has a source. Today only the pre-workout check-in; later the watch
 *   (Samsung Energy score, US40) plugs in as source "watch".
 * - Sources are never mixed: a score is compared only with my own average from the SAME source,
 *   so different scales (feeling vs. measurement) don't skew the comparison.
 * - It is information for me and the coach. The app gives no training advice from it.
 */

export type ReadinessSource = "checkin" | "watch";

export const READINESS_SOURCES: readonly ReadinessSource[] = ["checkin", "watch"];

export const READINESS_SOURCE_LABEL: Record<ReadinessSource, string> = {
  checkin: "z check-inu",
  watch: "z hodinek",
};

export type ReadinessReading = { at: string; score: number; source: ReadinessSource };

/** Average from the last N readings of the same source. */
export const BASELINE_WINDOW = 10;
/** Fewer earlier readings than this: no average yet. */
export const BASELINE_MIN = 3;
/** Difference within ± this counts as "as usual". */
export const SAME_BAND = 5;

/** Check-in weights: sleep 35 %, energy 40 %, soreness 25 % (inverted, 1 = none is best). */
export const CHECKIN_WEIGHTS = { sleep: 0.35, energy: 0.4, soreness: 0.25 } as const;

const clamp15 = (n: number) => Math.min(5, Math.max(1, n));

/** Score 0–100 from the 1–5 check-in scales. 3/3/3 = 50. */
export function checkinReadiness(c: { sleep: number; energy: number; soreness: number }): number {
  const up = (n: number) => (clamp15(n) - 1) / 4;
  const value =
    CHECKIN_WEIGHTS.sleep * up(c.sleep) +
    CHECKIN_WEIGHTS.energy * up(c.energy) +
    CHECKIN_WEIGHTS.soreness * (1 - up(c.soreness));
  return Math.round(value * 100);
}

export type Baseline = { avg: number; n: number };

/**
 * My usual readiness from one source: average of the last BASELINE_WINDOW readings
 * of that source before `before` (all when omitted). Null with fewer than BASELINE_MIN.
 */
export function baselineOf(readings: ReadinessReading[], source: ReadinessSource, before?: string): Baseline | null {
  const limit = before ? Date.parse(before) : Infinity;
  const same = readings
    .filter((r) => r.source === source && Date.parse(r.at) < limit)
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(-BASELINE_WINDOW);
  if (same.length < BASELINE_MIN) return null;
  return { avg: Math.round(same.reduce((s, r) => s + r.score, 0) / same.length), n: same.length };
}

/** How many earlier readings of the source there are (for "average after 3 check-ins"). */
export function countOf(readings: ReadinessReading[], source: ReadinessSource, before?: string) {
  const limit = before ? Date.parse(before) : Infinity;
  return readings.filter((r) => r.source === source && Date.parse(r.at) < limit).length;
}

/** "o 15 pod tvým obvyklým", "o 8 nad tvým obvyklým", "jako obvykle". */
export function diffLabel(diff: number) {
  if (Math.abs(diff) < SAME_BAND) return "jako obvykle";
  return diff < 0 ? `o ${-diff} pod tvým obvyklým` : `o ${diff} nad tvým obvyklým`;
}

/** Readiness as it goes into the protocol and to the coach. */
export type ReadinessSnapshot = {
  score: number;
  source: ReadinessSource;
  /** My average from the same source before this reading; null while there are too few. */
  baseline: number | null;
  /** score − baseline; null without a baseline. */
  diff_vs_baseline: number | null;
};

export function snapshot(
  score: number,
  source: ReadinessSource,
  readings: ReadinessReading[],
  at: string,
): ReadinessSnapshot {
  const base = baselineOf(readings, source, at);
  return {
    score,
    source,
    baseline: base?.avg ?? null,
    diff_vs_baseline: base ? score - base.avg : null,
  };
}
