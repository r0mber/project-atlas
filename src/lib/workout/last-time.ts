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
