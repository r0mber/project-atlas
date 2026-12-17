import type { Challenge, PlannedExercise, PlannedSet, PlannedWorkout } from "@/lib/schemas/plan";
import type { SetIssue, SkipReason } from "@/lib/schemas/protocol";

/** Shared between server (data layer) and client (workout mode UI). */

export type SetKind = PlannedSet["kind"];

export type CheckIn = {
  sleep: number;
  energy: number;
  soreness: number;
  pain?: string;
  note?: string;
  body_weight_kg?: number;
};

export type CardioResult = {
  durationMin: number | null;
  distanceKm: number | null;
  avgHr: number | null;
  maxHr: number | null;
  doneAt: string | null;
};

/** Catalog exercise an exercise of a workout points to. */
export type ExerciseRef = { id: string; code: string; name: string };

export type SessionExercise = {
  id: string;
  /** Index in the trainer's plan; null = added in the gym (then `added` is true). */
  planIndex: number | null;
  /** Added during the workout, not in the trainer's plan. */
  added: boolean;
  sortOrder: number;
  /** Superset letter ("A"): as planned, or joined / split in the gym. Null = not in a superset. */
  group: string | null;
  /** What is being done now: the replacement's plan when replaced, otherwise the original plan. */
  plan: PlannedExercise;
  /** The exercise as the trainer planned it (added exercises: as entered in the gym). */
  original: PlannedExercise;
  /** Catalog exercise of the original plan (null = could not be paired). */
  exercise: ExerciseRef | null;
  /** Name of the replacement (also for replacements typed before the catalog existed). */
  replacedWith: string | null;
  replacedExercise: ExerciseRef | null;
  /** Planned sets of the replacement, chosen in the gym. */
  replacement: PlannedExercise | null;
  /** My own sets / reps / kg set up before the start; `original` stays the trainer's plan. */
  adjusted: PlannedExercise | null;
  skipped: boolean;
  skipReason: SkipReason | null;
  skipNote: string | null;
  /** Pain during this exercise. */
  pain: string | null;
  notes: string | null;
  cardio: CardioResult;
  /** Coach's challenge on this exercise (from the trainer's plan; never on added exercises). */
  challenge: Challenge | null;
  /** When the challenge was shown in workout mode. */
  challengeRevealedAt: string | null;
  /** Answer to a "manual" challenge: true = done, false = not done, null = not answered. */
  challengeManual: boolean | null;
};

export type SessionSet = {
  id: string;
  exerciseId: string;
  plannedIndex: number | null;
  kind: SetKind;
  reps: number | null;
  durationS: number | null;
  weightKg: number | null;
  rpe: number | null;
  note: string | null;
  completedAt: string;
  /** Planned set that was not done; reps and weight are null. */
  skipped: boolean;
  skipReason: SkipReason | null;
  issues: SetIssue[];
};

export type WorkoutSession = {
  id: string;
  plannedWorkoutId: string | null;
  title: string;
  workout: PlannedWorkout;
  status: "in_progress" | "done" | "abandoned";
  startedAt: string;
  finishedAt: string | null;
  checkin: CheckIn;
  sessionRpe: number | null;
  notes: string | null;
  /** Sorted by sortOrder. */
  exercises: SessionExercise[];
  /** Sorted by completedAt. */
  sets: SessionSet[];
};
