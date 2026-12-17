import { matchByName, type CatalogExercise } from "@/lib/exercises/catalog";
import type { SessionExercise, SetKind } from "./types";

/** Shared between server (data layer) and client (workout mode UI). */

export type LastSet = {
  kind: SetKind;
  reps: number | null;
  durationS: number | null;
  weightKg: number | null;
  rpe: number | null;
};

/** What was done on an exercise in the latest finished workout that had it. */
export type LastTime = {
  sessionId: string;
  startedAt: string;
} & (
  | { type: "strength"; sets: LastSet[] }
  | { type: "cardio"; durationMin: number | null; distanceKm: number | null; avgHr: number | null }
);

/** Last time per exercise key (see exerciseKey). */
export type LastTimes = Record<string, LastTime>;

/**
 * Key that pairs an exercise across workouts: the catalog code of what is being done
 * (the replacement when replaced), so it works after a replacement too.
 * Exercises that can't be paired with the catalog fall back to their name.
 */
export function exerciseKey(
  ex: { code: string | null; replacedCode: string | null; name: string; replacedWith: string | null },
  catalog: Pick<CatalogExercise, "code" | "name" | "aliases">[],
): string {
  const replaced = ex.replacedWith?.trim();
  const code = replaced
    ? (ex.replacedCode ?? matchByName(catalog, replaced)?.code)
    : (ex.code ?? matchByName(catalog, ex.name)?.code);
  return code ?? `nazev:${(replaced || ex.name).trim()}`;
}

export function sessionExerciseKey(ex: SessionExercise, catalog: Pick<CatalogExercise, "code" | "name" | "aliases">[]) {
  return exerciseKey(
    {
      code: ex.exercise?.code ?? null,
      replacedCode: ex.replacedExercise?.code ?? null,
      name: ex.original.name,
      replacedWith: ex.replacedWith,
    },
    catalog,
  );
}

const nf = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 2 });

/** One short line for overviews: "140 kg × 5, 5, 4", "8, 7, 6 op.", "40 s, 45 s", "20 min". */
export function lastTimeSummary(last: LastTime): string | null {
  if (last.type === "cardio") {
    const parts = [
      last.durationMin !== null ? `${nf.format(last.durationMin)} min` : null,
      last.distanceKm !== null ? `${nf.format(last.distanceKm)} km` : null,
    ].filter(Boolean);
    return parts.length ? parts.join(" · ") : null;
  }
  const work = last.sets.filter((s) => s.kind !== "warmup");
  if (!work.length) return null;
  if (work.every((s) => s.durationS !== null && s.reps === null)) return work.map((s) => `${s.durationS} s`).join(", ");
  const top = Math.max(...work.map((s) => s.weightKg ?? 0));
  const reps = work.map((s) => s.reps ?? 0).join(", ");
  return top > 0 ? `${nf.format(top)} kg × ${reps}` : `${reps} op.`;
}

/** Average of an exercise's recent workouts, set by set (see averageByKey). */
export type AverageSets = { sessions: number; sets: LastSet[] };

/** Recent average per exercise key. */
export type Averages = Record<string, AverageSets>;

type HistorySet = {
  sessionId: string;
  startedAt: string;
  key: string;
  kind: string;
  reps: number | null;
  durationS: number | null;
  weightKg: number | null;
};

const avgOf = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x !== null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

/**
 * Work sets (no warm-ups) of each exercise averaged position by position over the workouts
 * started from `since` up to `before`: set 1 against set 1 and so on. A position is kept when at
 * least half of those workouts had it. Weights rounded to 0.5 kg, reps to 0.1, seconds to whole.
 * `sets` must be in the order they were done.
 */
export function averageByKey(sets: HistorySet[], since: number, before: number): Averages {
  const bySession = new Map<string, Map<string, HistorySet[]>>();
  for (const s of sets) {
    const t = Date.parse(s.startedAt);
    if (s.kind === "warmup" || t < since || t >= before) continue;
    const perKey = bySession.get(s.key) ?? new Map<string, HistorySet[]>();
    const list = perKey.get(s.sessionId) ?? [];
    list.push(s);
    perKey.set(s.sessionId, list);
    bySession.set(s.key, perKey);
  }

  const out: Averages = {};
  for (const [key, perSession] of bySession) {
    const sessions = [...perSession.values()];
    const longest = Math.max(...sessions.map((l) => l.length));
    const avgSets: LastSet[] = [];
    for (let i = 0; i < longest; i++) {
      const at = sessions.map((l) => l[i]).filter(Boolean);
      if (at.length * 2 < sessions.length) break;
      const kg = avgOf(at.map((s) => s.weightKg));
      const reps = avgOf(at.map((s) => s.reps));
      const dur = avgOf(at.map((s) => s.durationS));
      avgSets.push({
        kind: "working",
        weightKg: kg === null ? null : Math.round(kg * 2) / 2,
        reps: reps === null ? null : Math.round(reps * 10) / 10,
        durationS: dur === null ? null : Math.round(dur),
        rpe: null,
      });
    }
    if (avgSets.length) out[key] = { sessions: sessions.length, sets: avgSets };
  }
  return out;
}
