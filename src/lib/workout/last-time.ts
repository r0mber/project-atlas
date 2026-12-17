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
