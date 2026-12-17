import { addDays, addMonths, monthOf, pragueDay, todayKey, weekStart } from "./dates";
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/exercises/catalog";
import type { ProgressSet } from "./stats";

/**
 * Lifted weight (kg × reps) per muscle group over a chosen period. Pure, usable on server and client.
 * Only work sets with weight count: warm-ups, bodyweight reps and holds have no tonnage.
 */

export const PERIODS = {
  "7d": { label: "7 dní", unit: "day", buckets: 7, compare: "předchozích 7 dní" },
  "4t": { label: "4 týdny", unit: "week", buckets: 4, compare: "předchozí 4 týdny" },
  "3m": { label: "3 měsíce", unit: "week", buckets: 13, compare: "předchozích 13 týdnů" },
  "12m": { label: "Rok", unit: "month", buckets: 12, compare: "předchozích 12 měsíců" },
  vse: { label: "Vše", unit: "month", buckets: 0, compare: null },
} as const;
export type PeriodKey = keyof typeof PERIODS;
export const DEFAULT_PERIOD: PeriodKey = "4t";

export function parsePeriod(value: unknown): PeriodKey {
  return typeof value === "string" && value in PERIODS ? (value as PeriodKey) : DEFAULT_PERIOD;
}

export type GroupKey = MuscleGroup | "other";

export type Totals = { tonnage: number; workouts: number; sets: number; reps: number };

export type GroupVolume = {
  group: GroupKey;
  label: string;
  tonnage: number;
  /** Same group in the previous period of the same length; null when there is none ("Vše"). */
  previous: number | null;
  sets: number;
};

export type Bucket = { start: string; label: string; tonnage: number; byGroup: Partial<Record<GroupKey, number>> };

export type VolumeStats = {
  period: PeriodKey;
  from: string;
  totals: Totals;
  previous: Totals | null;
  groups: GroupVolume[];
  buckets: Bucket[];
};

type Unit = "day" | "week" | "month";

/** Start key of the bucket a day falls in. */
function bucketOf(day: string, unit: Unit) {
  if (unit === "day") return day;
  if (unit === "week") return weekStart(day);
  return `${monthOf(day)}-01`;
}

function shift(start: string, unit: Unit, n: number) {
  if (unit === "day") return addDays(start, n);
  if (unit === "week") return addDays(start, 7 * n);
  return `${addMonths(start.slice(0, 7), n)}-01`;
}

const WEEKDAYS = ["po", "út", "st", "čt", "pá", "so", "ne"];
const MONTHS = ["led", "úno", "bře", "dub", "kvě", "čvn", "čvc", "srp", "zář", "říj", "lis", "pro"];

function bucketLabel(start: string, unit: Unit) {
  const [y, m, d] = start.split("-").map(Number);
  if (unit === "day") return WEEKDAYS[(new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7];
  if (unit === "week") return `${d}. ${m}.`;
  return m === 1 ? `${MONTHS[0]} ${String(y).slice(2)}` : MONTHS[m - 1];
}

const emptyTotals = (): Totals => ({ tonnage: 0, workouts: 0, sets: 0, reps: 0 });

export const tonnageOf = (s: ProgressSet) =>
  s.kind !== "warmup" && s.weightKg && s.weightKg > 0 && s.reps ? s.weightKg * s.reps : 0;

export function volumeStats(
  sets: ProgressSet[],
  groupOf: (code: string) => MuscleGroup | undefined,
  period: PeriodKey,
  today = todayKey(),
): VolumeStats {
  const { unit, buckets: count } = PERIODS[period];
  const current = bucketOf(today, unit);

  // "Vše" starts at the first month with any set.
  let n: number = count;
  if (!n) {
    const first = sets.length ? bucketOf(pragueDay(sets[0].startedAt), unit) : current;
    n = 1;
    for (let s = current; s > first && n < 240; s = shift(s, unit, -1)) n++;
  }
  const from = shift(current, unit, -(n - 1));
  const prevFrom = count ? shift(from, unit, -n) : null;

  const starts = Array.from({ length: n }, (_, i) => shift(from, unit, i));
  const index = new Map(starts.map((s, i) => [s, i]));
  const buckets: Bucket[] = starts.map((start) => ({ start, label: bucketLabel(start, unit), tonnage: 0, byGroup: {} }));

  const totals = emptyTotals();
  const previous = prevFrom ? emptyTotals() : null;
  const sessions = new Set<string>();
  const prevSessions = new Set<string>();
  const groups = new Map<GroupKey, { tonnage: number; previous: number; sets: number }>();
  const groupRow = (g: GroupKey) => {
    let row = groups.get(g);
    if (!row) groups.set(g, (row = { tonnage: 0, previous: 0, sets: 0 }));
    return row;
  };

  for (const s of sets) {
    if (s.kind === "warmup") continue;
    const day = pragueDay(s.startedAt);
    if (day > today) continue;
    const group: GroupKey = (s.code && groupOf(s.code)) || "other";
    if (group === "cardio") continue;
    const t = tonnageOf(s);

    if (day >= from) {
      const b = buckets[index.get(bucketOf(day, unit))!];
      if (!b) continue;
      b.tonnage += t;
      b.byGroup[group] = (b.byGroup[group] ?? 0) + t;
      totals.tonnage += t;
      totals.sets += 1;
      totals.reps += s.reps ?? 0;
      sessions.add(s.sessionId);
      const row = groupRow(group);
      row.tonnage += t;
      row.sets += 1;
    } else if (previous && prevFrom && day >= prevFrom) {
      previous.tonnage += t;
      previous.sets += 1;
      previous.reps += s.reps ?? 0;
      prevSessions.add(s.sessionId);
      groupRow(group).previous += t;
    }
  }
  totals.workouts = sessions.size;
  if (previous) previous.workouts = prevSessions.size;

  const label = (g: GroupKey) => (g === "other" ? "Nezařazené" : MUSCLE_GROUPS[g]);
  const list: GroupVolume[] = [...groups]
    .filter(([, r]) => r.tonnage > 0 || r.previous > 0)
    .map(([group, r]) => ({ group, label: label(group), tonnage: r.tonnage, previous: previous ? r.previous : null, sets: r.sets }))
    .sort((a, b) => b.tonnage - a.tonnage || (b.previous ?? 0) - (a.previous ?? 0));

  return { period, from, totals, previous, groups: list, buckets };
}

/** "12,4 t" from 1 000 kg up, "850 kg" below. */
export function fmtTonnage(kg: number) {
  if (kg >= 1000) {
    const t = kg / 1000;
    return `${new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: t >= 100 ? 0 : 1 }).format(t)} t`;
  }
  return `${Math.round(kg)} kg`;
}

/** Percent change, null when there is nothing to compare with. */
export function change(now: number, before: number | null) {
  if (before === null || before <= 0) return null;
  return Math.round(((now - before) / before) * 100);
}
