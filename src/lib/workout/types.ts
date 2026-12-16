import type { PlannedExercise, PlannedSet, PlannedWorkout } from "@/lib/schemas/plan";

/** Shared between server (data layer) and client (workout mode UI). */

export type SetKind = PlannedSet["kind"];

export type CheckIn = {
  sleep: number;
  energy: number;
  soreness: number;
  pain?: string;
  note?: string;
};

export type CardioResult = {
  durationMin: number | null;
  distanceKm: number | null;
  avgHr: number | null;
  maxHr: number | null;
  doneAt: string | null;
};

export type SessionExercise = {
  id: string;
  planIndex: number;
  sortOrder: number;
  plan: PlannedExercise;
  replacedWith: string | null;
  skipped: boolean;
  notes: string | null;
  cardio: CardioResult;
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
