import type { PlannedExercise, PlannedSet, PlannedWorkout } from "@/lib/schemas/plan";

const num = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 });

export function repsLabel(set: PlannedSet) {
  if (set.duration_s !== undefined) return `${set.duration_s} s`;
  const reps = set.reps_max && set.reps_max !== set.reps ? `${set.reps}–${set.reps_max}` : `${set.reps}`;
  return set.kind === "amrap" ? `${reps}+` : reps;
}

export function weightLabel(set: PlannedSet) {
  return set.weight_kg == null ? "vlastní váha" : `${num.format(set.weight_kg)} kg`;
}

/** Short one-line summary, e.g. "3 × 6–8 · 60 kg (+2 rozcvičky)" or "25 min · 2,5 km". */
export function summarizeExercise(ex: PlannedExercise): string {
  if (ex.type === "cardio") {
    const parts = [`${num.format(ex.duration_min)} min`];
    if (ex.distance_km !== undefined) parts.push(`${num.format(ex.distance_km)} km`);
    if (ex.target_hr) parts.push(`TF ${ex.target_hr.min}–${ex.target_hr.max}`);
    return parts.join(" · ");
  }

  const working = ex.sets.filter((s) => s.kind !== "warmup");
  const warmups = ex.sets.length - working.length;
  const main = working.length ? working : ex.sets;

  // Group consecutive identical sets: "3 × 8 · 50 kg".
  const groups: { count: number; label: string }[] = [];
  for (const set of main) {
    const label = `${repsLabel(set)} · ${weightLabel(set)}`;
    const last = groups.at(-1);
    if (last && last.label === label) last.count++;
    else groups.push({ count: 1, label });
  }
  let text = groups.map((g) => `${g.count} × ${g.label}`).join(", ");
  if (ex.per_side) text += " na stranu";
  if (warmups > 0 && working.length) text += ` (+${warmups} ${warmups === 1 ? "rozcvička" : "rozcvičky"})`;
  return text;
}

export function countLabel(workout: PlannedWorkout) {
  const n = workout.exercises.length;
  const word = n === 1 ? "cvik" : n < 5 ? "cviky" : "cviků";
  const parts = [`${n} ${word}`];
  if (workout.estimated_min) parts.push(`~${workout.estimated_min} min`);
  return parts.join(" · ");
}
