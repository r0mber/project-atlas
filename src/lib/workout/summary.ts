import { exerciseMode, fmtTopSet, sessionPoints, type MetricKey, type ProgressSet } from "@/lib/progress/stats";
import type { CatalogExercise } from "@/lib/exercises/catalog";
import { sessionExerciseKey } from "./last-time";
import type { RecordKind } from "./records";
import type { WorkoutSession } from "./types";

/**
 * Overview after a finished workout: a few numbers and the best set of every exercise,
 * each compared with last time and with the average of the last 6 weeks.
 * Pure: the page passes in the history; everything comes back as ready-made labels.
 */

export type Baseline = "last" | "avg";

/** How many days back the average reaches. */
export const AVG_DAYS = 42;

/** up = better, down = worse, same = no change, info = a change that is neither (time, RPE). */
export type Direction = "up" | "down" | "same" | "info";

/** Today against one baseline: "minule 80 kg × 8" and "+2,5 kg · +3 %". */
export type Versus = { ref: string; delta: string; dir: Direction };

export type SummaryTile = { label: string; value: string; note?: string; vs: Record<Baseline, Versus | null> };

export type SummaryRow = {
  name: string;
  today: string;
  /** Done for the first time: nothing to compare with. */
  first: boolean;
  vs: Record<Baseline, Versus | null>;
};

export type WorkoutSummary = {
  tiles: SummaryTile[];
  small: SummaryTile[];
  rows: SummaryRow[];
  /** Header of each tab, e.g. "Minule" / "Ø 6 týdnů". */
  baselines: Record<Baseline, { title: string; detail: string }>;
};

/** A finished workout before this one (for duration, RPE, volume). */
export type PastSession = {
  id: string;
  title: string;
  startedAt: string;
  finishedAt: string;
  sessionRpe: number | null;
};

const nf = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });
const signed = (v: number, fmt: (n: number) => string) => (v > 0 ? `+${fmt(v)}` : v < 0 ? `−${fmt(-v)}` : fmt(0));
const sameTitle = (a: string, b: string) => a.trim().toLocaleLowerCase("cs") === b.trim().toLocaleLowerCase("cs");
const minutes = (s: { startedAt: string; finishedAt: string }) =>
  Math.max(0, Math.round((Date.parse(s.finishedAt) - Date.parse(s.startedAt)) / 60_000));
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const dayLabel = (iso: string) =>
  new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric" }).format(new Date(iso));

/** Percentage change, rounded; null when there is no base to divide by. */
function pct(today: number, base: number) {
  if (base <= 0) return null;
  return Math.round(((today - base) / base) * 100);
}

/** "+2,5 kg · +3 %" (or "stejně"); `better` says which way is an improvement (null = neither). */
function versus(
  ref: string,
  today: number,
  base: number,
  unit: (v: number) => string,
  better: "more" | "less" | null,
  round: (v: number) => number = (v) => v,
  withPct = true,
): Versus {
  const diff = round(today - base);
  if (diff === 0) return { ref, delta: "= stejně", dir: "same" };
  const p = withPct ? pct(today, base) : null;
  const delta = `${signed(diff, unit)}${p !== null && p !== 0 ? ` · ${signed(p, (n) => `${n} %`)}` : ""}`;
  const dir: Direction = better === null ? "info" : (diff > 0) === (better === "more") ? "up" : "down";
  return { ref, delta, dir };
}

const PRIMARY: Record<"weight" | "reps" | "time", MetricKey> = { weight: "kg", reps: "reps", time: "time" };
const halfKg = (v: number) => Math.round(v * 2) / 2;
const whole = (v: number) => Math.round(v);
const unitOf = (metric: MetricKey) => (v: number) =>
  metric === "time" ? `${nf0.format(v)} s` : metric === "kg" ? `${nf.format(v)} kg` : `${nf0.format(v)} op.`;

export function buildSummary(input: {
  session: WorkoutSession;
  /** Logged strength sets of all finished workouts (getProgressSets); this one is left out here. */
  history: ProgressSet[];
  /** Finished workouts before this one, any order. */
  past: PastSession[];
  catalog: Pick<CatalogExercise, "code" | "name" | "aliases">[];
  records?: Map<string, RecordKind[]>;
  /** Average rest between sets, already formatted ("1:52"). */
  restBetweenSets: string | null;
}): WorkoutSummary {
  const { session, catalog, records } = input;
  const start = Date.parse(session.startedAt);
  const since = start - AVG_DAYS * 86_400_000;
  const history = input.history.filter((s) => s.sessionId !== session.id && Date.parse(s.startedAt) < start);

  // This workout's sets in the same shape as the history.
  const keys = new Map(session.exercises.map((e) => [e.id, sessionExerciseKey(e, catalog)]));
  const exById = new Map(session.exercises.map((e) => [e.id, e]));
  const todaySets: ProgressSet[] = [];
  for (const set of session.sets) {
    const ex = exById.get(set.exerciseId);
    if (!ex || set.skipped || ex.skipped || ex.plan.type !== "strength") continue;
    todaySets.push({
      sessionId: session.id,
      startedAt: session.startedAt,
      key: keys.get(ex.id)!,
      code: null,
      exercise: ex.replacedWith ?? ex.original.name,
      kind: set.kind,
      reps: set.reps,
      durationS: set.durationS,
      weightKg: set.weightKg,
    });
  }

  // ---- Same workout before (same title): duration, volume, work sets, RPE ----
  const volumeBySession = new Map<string, number>();
  const workBySession = new Map<string, number>();
  for (const s of history) {
    volumeBySession.set(s.sessionId, (volumeBySession.get(s.sessionId) ?? 0) + (s.reps ?? 0) * (s.weightKg ?? 0));
    if (s.kind !== "warmup") workBySession.set(s.sessionId, (workBySession.get(s.sessionId) ?? 0) + 1);
  }
  const same = input.past
    .filter((p) => p.id !== session.id && Date.parse(p.startedAt) < start && sameTitle(p.title, session.title))
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  const last = same[0] ?? null;
  const recent = same.filter((p) => Date.parse(p.startedAt) >= since);

  const todayVolume = todaySets.reduce((sum, s) => sum + (s.reps ?? 0) * (s.weightKg ?? 0), 0);
  const todayWork = todaySets.filter((s) => s.kind !== "warmup").length;
  const todayMin = session.finishedAt ? minutes({ startedAt: session.startedAt, finishedAt: session.finishedAt }) : 0;

  /** Compare one session-level number with last time and with the 6-week average. */
  function sessionVs(
    today: number | null,
    of: (p: PastSession) => number | null,
    unit: (v: number) => string,
    better: "more" | "less" | null,
    round: (v: number) => number = whole,
    withPct = false,
  ): Record<Baseline, Versus | null> {
    if (today === null) return { last: null, avg: null };
    const lastV = last ? of(last) : null;
    const avgVals = recent.map(of).filter((v): v is number => v !== null);
    const avgV = avgVals.length ? mean(avgVals) : null;
    return {
      last: lastV !== null ? versus(`minule ${unit(round(lastV))}`, today, lastV, unit, better, round, withPct) : null,
      avg: avgV !== null ? versus(`Ø ${unit(round(avgV))}`, today, avgV, unit, better, round, withPct) : null,
    };
  }

  const kgUnit = (v: number) => `${nf0.format(v)} kg`;
  const minUnit = (v: number) => `${nf0.format(v)} min`;

  // Planned sets done (strength only; added exercises count with their own plan).
  let planned = 0;
  let plannedDone = 0;
  for (const ex of session.exercises) {
    if (ex.plan.type !== "strength") continue;
    planned += ex.plan.sets.length;
    if (ex.skipped) continue;
    const done = new Set(
      session.sets.filter((s) => s.exerciseId === ex.id && !s.skipped && s.plannedIndex !== null).map((s) => s.plannedIndex),
    );
    plannedDone += Math.min(done.size, ex.plan.sets.length);
  }
  const missed = planned - plannedDone;

  // Records: how many sets, on which exercises.
  const recordNames: string[] = [];
  let recordCount = 0;
  for (const set of session.sets) {
    if (!records?.get(set.id)?.length) continue;
    recordCount++;
    const ex = exById.get(set.exerciseId);
    const name = ex ? (ex.replacedWith ?? ex.original.name) : null;
    if (name && !recordNames.includes(name)) recordNames.push(name);
  }

  const none = { last: null, avg: null };
  const tiles: SummaryTile[] = [
    {
      label: "Délka",
      value: minUnit(todayMin),
      vs: sessionVs(session.finishedAt ? todayMin : null, minutes, minUnit, null),
    },
    {
      label: "Zvednuto",
      value: kgUnit(Math.round(todayVolume)),
      vs: sessionVs(todayVolume, (p) => volumeBySession.get(p.id) ?? null, kgUnit, "more", whole, true),
    },
    {
      label: "Série podle plánu",
      value: `${plannedDone} / ${planned}`,
      note: missed > 0 ? (missed === 1 ? "1 vynechaná" : missed < 5 ? `${missed} vynechané` : `${missed} vynechaných`) : "vše hotové",
      vs: none,
    },
    {
      label: "Rekordy",
      value: String(recordCount),
      note: recordNames.length ? recordNames.join(", ") : "tentokrát žádný",
      vs: none,
    },
  ];

  const small: SummaryTile[] = [
    {
      label: "RPE",
      value: session.sessionRpe !== null ? `${nf.format(session.sessionRpe)}/10` : "–",
      vs: sessionVs(session.sessionRpe, (p) => p.sessionRpe, (v) => nf.format(v), null, (v) => Math.round(v * 2) / 2),
    },
    { label: "⌀ pauza", value: input.restBetweenSets ?? "–", vs: none },
    {
      label: "Pracovní série",
      value: String(todayWork),
      vs: sessionVs(todayWork, (p) => workBySession.get(p.id) ?? null, (v) => nf0.format(v), null),
    },
  ];

  // ---- Exercises: best set today vs that exercise's last time and its 6-week average ----
  const histByKey = new Map<string, ProgressSet[]>();
  for (const s of history) {
    const list = histByKey.get(s.key) ?? [];
    list.push(s);
    histByKey.set(s.key, list);
  }
  const startedAt = new Map(history.map((s) => [s.sessionId, s.startedAt]));

  const rows: SummaryRow[] = [];
  const seen = new Set<string>();
  for (const ex of session.exercises) {
    const key = keys.get(ex.id)!;
    if (seen.has(key)) continue;
    const mine = todaySets.filter((s) => s.key === key);
    if (!mine.length) continue;
    seen.add(key);

    const hist = histByKey.get(key) ?? [];
    const mode = exerciseMode([...hist, ...mine]);
    const metric = PRIMARY[mode];
    const today = sessionPoints(mine, mode)[0];
    if (!today || today.values[metric] === undefined) continue;
    const todayV = today.values[metric]!;
    const points = sessionPoints(hist, mode).filter((p) => p.values[metric] !== undefined);
    const name = mine[0].exercise;
    const round = metric === "kg" ? halfKg : whole;
    const unit = unitOf(metric);

    if (!points.length) {
      rows.push({ name, today: fmtTopSet(today.top), first: true, vs: { last: null, avg: null } });
      continue;
    }

    const lastP = points[points.length - 1];
    let lastVs = versus(`minule ${fmtTopSet(lastP.top)}`, todayV, lastP.values[metric]!, unit, "more", round);
    // Same weight: say what changed in reps instead.
    if (lastVs.dir === "same" && metric === "kg" && today.top?.reps != null && lastP.top?.reps != null) {
      const reps = today.top.reps - lastP.top.reps;
      if (reps !== 0) lastVs = { ...lastVs, delta: `${signed(reps, (n) => `${n} op.`)}`, dir: reps > 0 ? "up" : "down" };
    }

    const window = points.filter((p) => Date.parse(startedAt.get(p.sessionId)!) >= since);
    const avgV = window.length ? mean(window.map((p) => p.values[metric]!)) : null;
    const avgVs =
      avgV !== null
        ? versus(`Ø ${unit(round(avgV))} (${window.length}×)`, todayV, avgV, unit, "more", round)
        : null;

    rows.push({ name, today: fmtTopSet(today.top), first: false, vs: { last: lastVs, avg: avgVs } });
  }

  return {
    tiles,
    small,
    rows,
    baselines: {
      last: { title: "Minule", detail: last ? `${session.title} ${dayLabel(last.startedAt)}` : "u cviků jejich poslední trénink" },
      avg: {
        title: "Ø 6 týdnů",
        detail: recent.length
          ? `průměr z ${recent.length}× ${session.title}`
          : `bez ${session.title} za 6 týdnů, cviky zvlášť`,
      },
    },
  };
}

