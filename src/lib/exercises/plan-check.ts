import type { NewExercise, Plan } from "@/lib/schemas/plan";
import { matchByName, normalizeName, type CatalogExercise } from "./catalog";

export type PlanCheck =
  | { ok: true; plan: Plan; toAdd: NewExercise[] }
  | { ok: false; errors: string[] };

/**
 * Checks that every exercise of an imported plan is in the catalog (or among the
 * plan's `new_exercises`). Exercises without `exercise_id` are paired by name;
 * the returned plan has `exercise_id` filled in everywhere.
 */
export function checkPlanAgainstCatalog(plan: Plan, catalog: CatalogExercise[]): PlanCheck {
  if (!catalog.length && !plan.new_exercises?.length) {
    return {
      ok: false,
      errors: [
        "Číselník cviků je prázdný, takže appka nezná žádný cvik z plánu. Nejdřív ho naplň: Nastavení → Číselník cviků → Import od trenéra.",
      ],
    };
  }

  const errors: string[] = [];
  const byCode = new Map(catalog.map((e) => [e.code, e]));
  const toAdd: NewExercise[] = [];
  const types = new Map<string, "strength" | "cardio">(catalog.map((e) => [e.code, e.type]));

  for (const [i, n] of (plan.new_exercises ?? []).entries()) {
    const existing = byCode.get(n.exercise_id);
    if (existing) {
      if (existing.type !== n.type) {
        errors.push(`Nový cvik ${i + 1} („${n.name}“): kód ${n.exercise_id} už v číselníku je jako jiný typ cviku.`);
      }
      continue; // Already in the catalog, nothing to add.
    }
    const sameName = matchByName(catalog, n.name);
    if (sameName) {
      errors.push(`Nový cvik ${i + 1} („${n.name}“) už v číselníku je s kódem ${sameName.code}. Použij ten.`);
      continue;
    }
    if (toAdd.some((a) => a.exercise_id === n.exercise_id || normalizeName(a.name) === normalizeName(n.name))) {
      errors.push(`Nový cvik ${i + 1} („${n.name}“) je v new_exercises dvakrát.`);
      continue;
    }
    toAdd.push(n.type === "cardio" ? { ...n, muscle_group: "cardio" } : n);
    types.set(n.exercise_id, n.type);
  }

  const workouts = plan.workouts.map((workout, w) => ({
    ...workout,
    exercises: workout.exercises.map((ex, x) => {
      const where = `trénink ${w + 1} › cvik ${x + 1} („${ex.name}“)`;
      const code = ex.exercise_id ?? matchByName(catalog, ex.name)?.code;
      if (!code) {
        errors.push(`${where}: chybí exercise_id a cvik s tímhle názvem v číselníku není.`);
        return ex;
      }
      const type = types.get(code);
      if (!type) {
        errors.push(
          `${where}: kód „${code}“ v číselníku cviků není. Buď ho přidej do číselníku, nebo ať ho trenér pošle v new_exercises.`,
        );
      } else if (type !== ex.type) {
        errors.push(`${where}: v číselníku je „${code}“ ${type === "cardio" ? "kardio" : "silový cvik"}, v plánu je jiný typ.`);
      }
      return { ...ex, exercise_id: code };
    }),
  }));

  if (errors.length) return { ok: false, errors: errors.slice(0, 8) };
  return { ok: true, plan: { ...plan, workouts }, toAdd };
}
