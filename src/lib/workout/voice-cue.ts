import { prefillDraft } from "./logic";
import type { SessionExercise, SessionSet } from "./types";

/** Czech plural of "sekunda" for a whole number. */
export function seconds(n: number) {
  if (n === 1) return "1 sekunda";
  if (n >= 2 && n <= 4) return `${n} sekundy`;
  return `${n} sekund`;
}

/** 80 → "80", 22.5 → "22,5" (Czech decimal comma, read correctly by cs-CZ voices). */
function num(n: number) {
  return String(Math.round(n * 100) / 100).replace(".", ",");
}

/** "dřep, 80 kilo, 8 opakování" – what comes after the rest. */
export function nextSetText(name: string, values: { reps: number | null; durationS: number | null; weightKg: number | null }) {
  const parts = [name];
  if (values.weightKg) parts.push(`${num(values.weightKg)} kilo`);
  if (values.durationS) parts.push(seconds(values.durationS));
  else if (values.reps) parts.push(`${values.reps} opakování`);
  return parts.join(", ");
}

/**
 * Text read out shortly before the rest ends, e.g.
 * "10 sekund. Další: dřep, 80 kilo, 8 opakování."
 * `exercise` is the one the runner shows (it already moved to the next one).
 */
export function restCueText(
  leadS: number,
  exercise: SessionExercise,
  sets: SessionSet[],
  plannedIndex: number | null,
  name: string,
) {
  const next =
    exercise.plan.type === "strength"
      ? nextSetText(name, prefillDraft(exercise, sets, plannedIndex))
      : name;
  return `${seconds(leadS)}. Další: ${next}.`;
}

/** Sample cue for Settings. */
export function restCueExample(leadS: number) {
  return `${seconds(leadS)}. Další: dřep, 80 kilo, 8 opakování.`;
}
