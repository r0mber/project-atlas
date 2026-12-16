import { PLAN_SCHEMA_ID, type Plan, type PlannedExercise } from "@/lib/schemas/plan";
import type { CatalogExercise } from "./catalog";

/**
 * A sample plan built only from exercises that are in the catalog, so "Vložit ukázku"
 * always imports (the catalog is the trainer's, it can be anything). Null = empty catalog.
 */
export function samplePlan(catalog: CatalogExercise[], today: string): Plan | null {
  const active = catalog.filter((e) => !e.archived);
  const strength = active.filter((e) => e.type === "strength").slice(0, 4);
  const cardio = active.find((e) => e.type === "cardio");
  if (!strength.length && !cardio) return null;

  const exercises: PlannedExercise[] = strength.map((e, i) => ({
    type: "strength",
    exercise_id: e.code,
    name: e.name,
    rest_s: i === 0 ? 120 : 90,
    sets: [
      { kind: "warmup", reps: 10, weight_kg: null },
      { kind: "working", reps: 8, reps_max: 10, weight_kg: null, rpe: 7 },
      { kind: "working", reps: 8, reps_max: 10, weight_kg: null, rpe: 8 },
    ],
  }));
  if (cardio) {
    exercises.push({ type: "cardio", exercise_id: cardio.code, name: cardio.name, duration_min: 10, intensity: "volně" });
  }

  return {
    schema: PLAN_SCHEMA_ID,
    created_at: today,
    trainer_note: "Ukázkový plán z tvého číselníku cviků. Váhy doplníš při cvičení.",
    workouts: [{ title: "Ukázkový trénink", estimated_min: 45, exercises }],
  };
}
