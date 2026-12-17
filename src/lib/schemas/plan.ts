import { z } from "zod";
import { cs } from "zod/locales";

// Czech default error messages (UI is in Czech).
z.config(cs());

/**
 * Plan from the AI trainer: a queue of upcoming workouts (no weekly schedule).
 * Documented in docs/schema.md. Keep both in sync and bump the version on breaking changes.
 */
export const PLAN_SCHEMA_ID = "atlas.plan/v1";

const text = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) => z.string().trim().max(max).optional();

/** Code of an exercise in the catalog (číselník), e.g. "bench-press". */
export const exerciseCodeSchema = z
  .string()
  .trim()
  .max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: "Kód cviku: malá písmena bez diakritiky, číslice a pomlčky." });

export const plannedSetSchema = z
  .object({
    kind: z.enum(["warmup", "working", "backoff", "drop", "amrap"]).default("working"),
    reps: z.number().int().min(1).max(100).optional(),
    reps_max: z.number().int().min(1).max(100).optional(),
    duration_s: z.number().int().min(1).max(3600).optional(),
    weight_kg: z.number().min(0).max(500).nullable().optional(),
    rpe: z.number().min(1).max(10).optional(),
    rest_s: z.number().int().min(0).max(900).optional(),
    note: optionalText(300),
  })
  .strict()
  .refine((s) => s.reps !== undefined || s.duration_s !== undefined, {
    message: "Série musí mít „reps“ nebo „duration_s“.",
  })
  .refine((s) => s.reps_max === undefined || (s.reps !== undefined && s.reps_max >= s.reps), {
    message: "„reps_max“ musí být větší nebo rovno „reps“.",
  });

/**
 * Optional challenge from the coach on one exercise: a small bonus inside the agreed plan
 * (never changes exercises, sets, weights or volume). Shown in workout mode when the athlete
 * reaches the exercise ("start") or after the n-th work set.
 */
export const challengeGoalSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("set_reps"),
      set: z.union([z.number().int().min(1).max(20), z.literal("last")]),
      reps_gte: z.number().int().min(1).max(100),
      weight_kg_gte: z.number().min(0).max(500).optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("all_sets"),
      reps_gte: z.number().int().min(1).max(100).optional(),
      weight_kg_gte: z.number().min(0).max(500).optional(),
      no_issues: z.boolean().optional(),
    })
    .strict(),
  z.object({ type: z.literal("total_reps"), gte: z.number().int().min(1).max(1000) }).strict(),
  z.object({ type: z.literal("hold_s"), gte: z.number().int().min(1).max(3600) }).strict(),
  z.object({ type: z.literal("rest_max_s"), lte: z.number().int().min(10).max(900) }).strict(),
  z.object({ type: z.literal("rpe_max"), lte: z.number().min(1).max(10) }).strict(),
  z
    .object({
      type: z.literal("rpe_reps"),
      reps_gte: z.number().int().min(1).max(100),
      rpe_lte: z.number().min(1).max(10),
    })
    .strict(),
  z
    .object({
      type: z.literal("cardio"),
      duration_min_gte: z.number().min(1).max(600).optional(),
      distance_km_gte: z.number().min(0).max(300).optional(),
    })
    .strict(),
  z.object({ type: z.literal("manual") }).strict(),
]);

export const challengeSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    title: text(80),
    text: text(400),
    reveal: z
      .union([z.literal("start"), z.object({ after_set: z.number().int().min(1).max(20) }).strict()])
      .default("start"),
    goal: challengeGoalSchema,
    xp: z.number().int().min(20).max(100),
  })
  .strict();

export const strengthExerciseSchema = z
  .object({
    type: z.literal("strength"),
    // Optional in the schema so workouts imported before the catalog still load; the import requires it.
    exercise_id: exerciseCodeSchema.optional(),
    name: text(120),
    equipment: optionalText(60),
    group: optionalText(10),
    rest_s: z.number().int().min(0).max(900).optional(),
    per_side: z.boolean().optional(),
    notes: optionalText(500),
    sets: z.array(plannedSetSchema).min(1).max(20),
    challenge: challengeSchema.optional(),
  })
  .strict();

export const cardioExerciseSchema = z
  .object({
    type: z.literal("cardio"),
    exercise_id: exerciseCodeSchema.optional(),
    name: text(120),
    duration_min: z.number().min(1).max(300),
    distance_km: z.number().min(0).max(200).optional(),
    intensity: optionalText(120),
    target_hr: z
      .object({ min: z.number().int().min(40).max(220), max: z.number().int().min(40).max(220) })
      .strict()
      .refine((hr) => hr.max >= hr.min, { message: "„max“ musí být větší nebo rovno „min“." })
      .optional(),
    notes: optionalText(500),
    challenge: challengeSchema.optional(),
  })
  .strict();

export const plannedExerciseSchema = z.discriminatedUnion("type", [
  strengthExerciseSchema,
  cardioExerciseSchema,
]);

export const plannedWorkoutSchema = z
  .object({
    title: text(120),
    focus: optionalText(200),
    estimated_min: z.number().int().min(5).max(300).optional(),
    warmup: optionalText(1000),
    cooldown: optionalText(1000),
    coach_notes: optionalText(2000),
    exercises: z.array(plannedExerciseSchema).min(1).max(40),
  })
  .strict()
  .refine((w) => w.exercises.filter((e) => e.challenge).length <= 2, {
    message: "Nejvýš 2 výzvy („challenge“) na trénink.",
  });

/** An exercise the trainer wants that is not in the catalog yet; the import adds it. */
export const newExerciseSchema = z
  .object({
    exercise_id: exerciseCodeSchema,
    name: text(120),
    type: z.enum(["strength", "cardio"]),
    muscle_group: z.enum(["chest", "back", "shoulders", "arms", "legs", "glutes", "core", "full_body", "cardio"]),
    equipment: z.enum(["barbell", "dumbbell", "kettlebell", "machine", "cable", "bodyweight", "band", "cardio_machine", "other"]),
  })
  .strict();

export const planSchema = z
  .object({
    schema: z.literal(PLAN_SCHEMA_ID),
    created_at: z.iso.date().optional(),
    trainer_note: optionalText(2000),
    new_exercises: z.array(newExerciseSchema).max(20).optional(),
    workouts: z.array(plannedWorkoutSchema).min(1).max(10),
  })
  .strict();

export type PlannedSet = z.infer<typeof plannedSetSchema>;
export type StrengthExercise = z.infer<typeof strengthExerciseSchema>;
export type CardioExercise = z.infer<typeof cardioExerciseSchema>;
export type PlannedExercise = z.infer<typeof plannedExerciseSchema>;
export type PlannedWorkout = z.infer<typeof plannedWorkoutSchema>;
export type Plan = z.infer<typeof planSchema>;
export type Challenge = z.infer<typeof challengeSchema>;
export type ChallengeGoal = z.infer<typeof challengeGoalSchema>;
export type NewExercise = z.infer<typeof newExerciseSchema>;

export type ParseResult = { ok: true; plan: Plan } | { ok: false; errors: string[] };

/** Parses raw text (JSON) into a plan and returns readable Czech errors. */
export function parsePlan(raw: string): ParseResult {
  const trimmed = stripCodeFence(raw.trim());
  if (!trimmed) return { ok: false, errors: ["Vlož JSON s plánem."] };

  let data: unknown;
  try {
    data = JSON.parse(trimmed);
  } catch (e) {
    const detail = e instanceof Error ? e.message : "";
    return { ok: false, errors: [`Tohle není platný JSON. ${detail}`.trim()] };
  }

  const result = planSchema.safeParse(data);
  if (result.success) return { ok: true, plan: result.data };

  const errors = result.error.issues.slice(0, 8).map((issue) => {
    return `${formatPath(issue.path)}: ${issue.message}`;
  });
  return { ok: false, errors };
}

const PATH_LABELS: Record<string, string> = {
  workouts: "trénink",
  exercises: "cvik",
  sets: "série",
  new_exercises: "nový cvik",
};

/** ["workouts", 0, "exercises", 2, "name"] -> "trénink 1 › cvik 3 › name" */
function formatPath(path: PropertyKey[]) {
  if (!path.length) return "Plán";
  const parts: string[] = [];
  for (let i = 0; i < path.length; i++) {
    const key = String(path[i]);
    const next = path[i + 1];
    if (key in PATH_LABELS && typeof next === "number") {
      parts.push(`${PATH_LABELS[key]} ${next + 1}`);
      i++;
    } else {
      parts.push(key);
    }
  }
  return parts.join(" › ");
}

/** The trainer may wrap JSON in ```json fences; accept that. */
function stripCodeFence(text: string) {
  const match = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  return match ? match[1] : text;
}
