import { daysBetween, pragueDay } from "./dates";

/** Body weight from check-ins. Pure, usable on server and client. */

export type WeightPoint = { day: string; kg: number };
export type SmoothedPoint = WeightPoint & { trend: number };

/**
 * Smoothed average so single readings (water, a big dinner) don't mislead:
 * exponential moving average weighted by the days between readings, about a 7-day window.
 */
export function smoothWeights(points: WeightPoint[], windowDays = 7): SmoothedPoint[] {
  const out: SmoothedPoint[] = [];
  for (const p of points) {
    const prev = out.at(-1);
    if (!prev) {
      out.push({ ...p, trend: p.kg });
      continue;
    }
    const gap = Math.max(1, daysBetween(prev.day, p.day));
    const alpha = 1 - Math.exp(-gap / windowDays);
    out.push({ ...p, trend: prev.trend + alpha * (p.kg - prev.trend) });
  }
  return out;
}

/** One reading per day (the last one), oldest first. */
export function weightsByDay(readings: { startedAt: string; kg: number }[]): WeightPoint[] {
  const byDay = new Map<string, number>();
  for (const r of [...readings].sort((a, b) => a.startedAt.localeCompare(b.startedAt))) {
    byDay.set(pragueDay(r.startedAt), r.kg);
  }
  return [...byDay].map(([day, kg]) => ({ day, kg }));
}

/** Change of the trend over the last `days` days (null when there is no reading that old). */
export function trendChange(points: SmoothedPoint[], days: number): number | null {
  const last = points.at(-1);
  if (!last) return null;
  const base = [...points].reverse().find((p) => daysBetween(p.day, last.day) >= days);
  return base ? last.trend - base.trend : null;
}

/** One morning measurement (Profil), composition values optional. */
export type BodyMeasurement = {
  day: string;
  measuredAt: string;
  /** Null when only other values were entered that day (e.g. waist alone). */
  kg: number | null;
  /** Waist circumference in cm, null when not measured that day. */
  waistCm: number | null;
  muscleKg: number | null;
  fatPct: number | null;
  fatKg: number | null;
  waterKg: number | null;
  bmi: number | null;
  bmrKcal: number | null;
};

export type CompositionKey = "muscleKg" | "fatPct" | "fatKg" | "waterKg" | "bmi" | "bmrKcal" | "waistCm";

/** Days with a value for `key`, oldest first. */
export function compositionSeries(list: BodyMeasurement[], key: CompositionKey): WeightPoint[] {
  return list.flatMap((m) => {
    const v = m[key];
    return v === null ? [] : [{ day: m.day, kg: v }];
  });
}

/** Change between the last value and the latest one at least `days` older (null when there is none). */
export function seriesChange(points: WeightPoint[], days: number): number | null {
  const last = points.at(-1);
  if (!last) return null;
  const base = [...points].reverse().find((p) => daysBetween(p.day, last.day) >= days);
  return base ? last.kg - base.kg : null;
}
