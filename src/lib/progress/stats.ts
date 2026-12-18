import { addDays, daysBetween, pragueDay, weekStart } from "./dates";

/** Pure progress maths, shared by the Progress and History screens. */

/** One logged strength set of a finished workout, flattened. */
export type ProgressSet = {
  sessionId: string;
  startedAt: string;
  /** Pairing key: catalog code, or "nazev:<name>" for exercises not in the catalog. */
  key: string;
  /** Catalog code, null when the exercise could not be paired. */
  code: string | null;
  /** Exercise name (replacement if the exercise was swapped). */
  exercise: string;
  kind: string;
  reps: number | null;
  durationS: number | null;
  weightKg: number | null;
  /** RPE of the set when logged (used by goals with an RPE limit). */
  rpe?: number | null;
};

/** What we can measure on an exercise: weights, bodyweight reps, or holds. */
export type ExerciseMode = "weight" | "reps" | "time";

export type MetricKey = "kg" | "e1rm" | "volume" | "reps" | "totalReps" | "time";

export const METRICS: Record<MetricKey, { label: string; unit: string; hint: string }> = {
  kg: { label: "Max kg", unit: "kg", hint: "Nejtěžší série v tréninku (bez rozcvičky)." },
  e1rm: {
    label: "Odhad 1RM",
    unit: "kg",
    hint: "Odhad maxima na 1 opakování podle Epleyho vzorce (váha × (1 + opakování / 30)), z nejlepší série do 12 opakování.",
  },
  volume: { label: "Objem", unit: "kg", hint: "Součet váha × opakování za všechny pracovní série." },
  reps: { label: "Max opakování", unit: "op.", hint: "Nejvíc opakování v jedné sérii." },
  totalReps: { label: "Opakování celkem", unit: "op.", hint: "Součet opakování za všechny pracovní série." },
  time: { label: "Nejdelší výdrž", unit: "s", hint: "Nejdelší série na čas." },
};

export const MODE_METRICS: Record<ExerciseMode, MetricKey[]> = {
  weight: ["kg", "e1rm", "volume"],
  reps: ["reps", "totalReps"],
  time: ["time"],
};

/** Epley estimate; only for 1–12 reps where it is reasonably accurate. */
export function estimate1rm(weightKg: number, reps: number): number | null {
  if (weightKg <= 0 || reps < 1 || reps > 12) return null;
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30);
}

const isWork = (s: ProgressSet) => s.kind !== "warmup";
const weighted = (s: ProgressSet) => (s.weightKg ?? 0) > 0 && (s.reps ?? 0) > 0;

export function exerciseMode(sets: ProgressSet[]): ExerciseMode {
  if (sets.some(weighted)) return "weight";
  if (sets.some((s) => (s.reps ?? 0) > 0)) return "reps";
  return "time";
}

/** Best set of a workout, for the "top set" column. */
export type TopSet = { weightKg: number | null; reps: number | null; durationS: number | null };

export type SessionPoint = {
  sessionId: string;
  day: string;
  values: Partial<Record<MetricKey, number>>;
  top: TopSet | null;
  sets: number;
  /** Metrics where this workout set a new best (not on the very first workout). */
  records: MetricKey[];
};

/** Per-workout values of one exercise, oldest first. */
export function sessionPoints(sets: ProgressSet[], mode: ExerciseMode): SessionPoint[] {
  const bySession = new Map<string, ProgressSet[]>();
  for (const s of sets) {
    if (!isWork(s)) continue;
    const list = bySession.get(s.sessionId) ?? [];
    list.push(s);
    bySession.set(s.sessionId, list);
  }

  const points: SessionPoint[] = [];
  for (const [sessionId, list] of bySession) {
    const values: SessionPoint["values"] = {};
    let top: TopSet | null = null;

    if (mode === "weight") {
      const w = list.filter(weighted);
      if (!w.length) continue;
      const best = w.reduce((a, b) => (b.weightKg! > a.weightKg! || (b.weightKg === a.weightKg && b.reps! > a.reps!) ? b : a));
      values.kg = best.weightKg!;
      values.volume = w.reduce((sum, s) => sum + s.weightKg! * s.reps!, 0);
      const e = w.map((s) => estimate1rm(s.weightKg!, s.reps!)).filter((v): v is number => v !== null);
      if (e.length) values.e1rm = Math.max(...e);
      top = { weightKg: best.weightKg, reps: best.reps, durationS: null };
    } else if (mode === "reps") {
      const r = list.filter((s) => (s.reps ?? 0) > 0);
      if (!r.length) continue;
      values.reps = Math.max(...r.map((s) => s.reps!));
      values.totalReps = r.reduce((sum, s) => sum + s.reps!, 0);
      top = { weightKg: null, reps: values.reps, durationS: null };
    } else {
      const t = list.filter((s) => (s.durationS ?? 0) > 0);
      if (!t.length) continue;
      values.time = Math.max(...t.map((s) => s.durationS!));
      top = { weightKg: null, reps: null, durationS: values.time };
    }

    points.push({ sessionId, day: pragueDay(list[0].startedAt), values, top, sets: list.length, records: [] });
  }

  const startedAt = new Map(sets.map((s) => [s.sessionId, s.startedAt]));
  points.sort((a, b) => Date.parse(startedAt.get(a.sessionId)!) - Date.parse(startedAt.get(b.sessionId)!));

  // Mark new bests (strictly better than everything before).
  const best: Partial<Record<MetricKey, number>> = {};
  points.forEach((p, i) => {
    for (const key of Object.keys(p.values) as MetricKey[]) {
      const v = p.values[key]!;
      if (i > 0 && (best[key] === undefined || v > best[key]!)) p.records.push(key);
      if (best[key] === undefined || v > best[key]!) best[key] = v;
    }
  });
  return points;
}

export type RecordItem = { value: number; day: string; sessionId: string; detail?: string };

export type Records = {
  best: Partial<Record<MetricKey, RecordItem>>;
  /** Heaviest weight for an exact rep count (weighted exercises only). */
  byReps: { reps: number; weightKg: number; day: string; sessionId: string }[];
};

export function personalRecords(sets: ProgressSet[], mode: ExerciseMode, points: SessionPoint[]): Records {
  const best: Records["best"] = {};
  for (const p of points) {
    for (const key of Object.keys(p.values) as MetricKey[]) {
      const v = p.values[key]!;
      if (!best[key] || v > best[key]!.value) best[key] = { value: v, day: p.day, sessionId: p.sessionId };
    }
  }

  const byReps: Records["byReps"] = [];
  if (mode === "weight") {
    const map = new Map<number, Records["byReps"][number]>();
    for (const s of sets) {
      if (!isWork(s) || !weighted(s) || s.reps! > 15) continue;
      const cur = map.get(s.reps!);
      if (!cur || s.weightKg! > cur.weightKg) {
        map.set(s.reps!, { reps: s.reps!, weightKg: s.weightKg!, day: pragueDay(s.startedAt), sessionId: s.sessionId });
      }
    }
    byReps.push(...[...map.values()].sort((a, b) => a.reps - b.reps));

    // Which set gave the best e1RM, for the record card.
    let e1: { v: number; s: ProgressSet } | null = null;
    for (const s of sets) {
      if (!isWork(s) || !weighted(s)) continue;
      const v = estimate1rm(s.weightKg!, s.reps!);
      if (v !== null && (!e1 || v > e1.v)) e1 = { v, s };
    }
    if (e1 && best.e1rm) best.e1rm.detail = `z ${fmtNum(e1.s.weightKg!)} kg × ${e1.s.reps}`;
    const kgPoint = points.find((p) => p.sessionId === best.kg?.sessionId);
    if (best.kg && kgPoint?.top?.reps) best.kg.detail = `× ${kgPoint.top.reps} op.`;
  }
  return { best, byReps };
}

export type ExerciseOverview = {
  key: string;
  code: string | null;
  name: string;
  mode: ExerciseMode;
  sessions: number;
  lastDay: string;
  lastStartedAt: string;
  /** Headline value: best e1RM / max kg / max reps / longest hold. */
  headline: { metric: MetricKey; value: number } | null;
  /** The latest workout set a new best. */
  recentRecord: boolean;
};

export function exerciseOverviews(sets: ProgressSet[]): ExerciseOverview[] {
  const byName = groupByExercise(sets);
  const out: ExerciseOverview[] = [];
  for (const [key, list] of byName) {
    const { code, exercise: name } = list[list.length - 1];
    const mode = exerciseMode(list);
    const points = sessionPoints(list, mode);
    if (!points.length) continue;
    const metric = MODE_METRICS[mode][0];
    const values = points.map((p) => p.values[metric]).filter((v): v is number => v !== undefined);
    const last = points[points.length - 1];
    const lastStartedAt = list.reduce((a, s) => (s.startedAt > a ? s.startedAt : a), list[0].startedAt);
    out.push({
      key,
      code,
      name,
      mode,
      sessions: points.length,
      lastDay: last.day,
      lastStartedAt,
      headline: values.length ? { metric, value: Math.max(...values) } : null,
      recentRecord: last.records.length > 0,
    });
  }
  return out.sort((a, b) => b.lastStartedAt.localeCompare(a.lastStartedAt) || a.name.localeCompare(b.name, "cs"));
}

/** Link to the progress of one exercise: by catalog code, or by name when not paired. */
export function progressHref(o: { code: string | null; name: string }, metric?: MetricKey) {
  const base = o.code ? `/progres/cvik?cvik=${encodeURIComponent(o.code)}` : `/progres/cvik?nazev=${encodeURIComponent(o.name)}`;
  return metric ? `${base}&m=${metric}` : base;
}

export function groupByExercise(sets: ProgressSet[]) {
  const map = new Map<string, ProgressSet[]>();
  for (const s of sets) {
    const list = map.get(s.key) ?? [];
    list.push(s);
    map.set(s.key, list);
  }
  return map;
}

// ---- Frequency (History screen) ---------------------------------------------

export type FrequencyStats = {
  /** Workouts per week, oldest first; last item = current week. */
  weeks: { start: string; count: number }[];
  avgPerWeek: number;
  /** Consecutive weeks with at least one workout, up to now (this week counts only if it has one). */
  weekStreak: number;
  total: number;
};

export function frequencyStats(days: string[], today: string, weeksBack = 12): FrequencyStats {
  const thisWeek = weekStart(today);
  const counts = new Map<string, number>();
  for (const d of days) counts.set(weekStart(d), (counts.get(weekStart(d)) ?? 0) + 1);

  const weeks = Array.from({ length: weeksBack }, (_, i) => {
    const start = addDays(thisWeek, -7 * (weeksBack - 1 - i));
    return { start, count: counts.get(start) ?? 0 };
  });

  // Average over the last 8 full weeks, or fewer if the history is shorter.
  const first = days.length ? days.reduce((a, b) => (a < b ? a : b)) : today;
  const fullWeeks = Math.min(8, Math.max(1, Math.floor(daysBetween(weekStart(first), thisWeek) / 7)));
  let sum = 0;
  for (let i = 1; i <= fullWeeks; i++) sum += counts.get(addDays(thisWeek, -7 * i)) ?? 0;
  const avgPerWeek = days.length ? sum / fullWeeks : 0;

  let weekStreak = 0;
  let w = counts.has(thisWeek) ? thisWeek : addDays(thisWeek, -7);
  while (counts.has(w)) {
    weekStreak++;
    w = addDays(w, -7);
  }

  return { weeks, avgPerWeek, weekStreak, total: days.length };
}

// ---- Formatting --------------------------------------------------------------

const nf = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 });
export const fmtNum = (v: number) => nf.format(v);

export function fmtMetric(metric: MetricKey, value: number) {
  if (metric === "time") {
    const m = Math.floor(value / 60);
    const s = Math.round(value % 60);
    return m ? `${m}:${String(s).padStart(2, "0")} min` : `${s} s`;
  }
  if (metric === "volume") return `${new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 }).format(value)} kg`;
  return `${fmtNum(metric === "e1rm" ? Math.round(value * 2) / 2 : value)} ${METRICS[metric].unit}`;
}

export function fmtTopSet(top: TopSet | null) {
  if (!top) return "–";
  if (top.weightKg !== null && top.reps !== null) return `${fmtNum(top.weightKg)} kg × ${top.reps}`;
  if (top.reps !== null) return `${top.reps} op.`;
  if (top.durationS !== null) return fmtMetric("time", top.durationS);
  return "–";
}

/** Short y-axis tick label. */
export function axisLabel(metric: MetricKey, v: number) {
  if (metric === "time") return `${Math.round(v)} s`;
  if (metric === "volume") return v >= 1000 ? `${fmtNum(v / 1000)} t` : `${Math.round(v)}`;
  return fmtNum(Math.round(v * 2) / 2);
}
