import { z } from "zod";
import { exerciseCodeSchema, plannedSetSchema } from "./plan";

/**
 * Protocol the app exports after a workout, for the AI trainer.
 * Documented in docs/schema.md and docs/trainer/atlas-format.md.
 * Rest fields were added later as optional keys, so older protocols still validate.
 */
export const PROTOCOL_SCHEMA_ID = "atlas.protocol/v1";

const score = z.number().int().min(1).max(5);
const optionalText = (max: number) => z.string().trim().max(max).optional();

export const SKIP_REASONS = ["occupied", "pain", "fatigue", "time", "equipment", "other"] as const;
export type SkipReason = (typeof SKIP_REASONS)[number];

/** What went wrong in a set: incomplete rep, spotter helped, form broke down. */
export const SET_ISSUES = ["incomplete", "spotted", "form"] as const;
export type SetIssue = (typeof SET_ISSUES)[number];

/** Coach's challenge on an exercise and how it went (see docs/trainer/atlas-format.md). */
export const challengeResultSchema = z
  .object({
    id: z.string().max(80),
    title: z.string().max(80),
    xp: z.number().int().min(0).max(100),
    result: z.enum(["completed", "failed", "void", "not_reached"]),
    value: z.record(z.string(), z.unknown()).optional(),
    revealed_at: z.iso.datetime({ offset: true }).nullable(),
    xp_awarded: z.number().int().min(0).max(100),
  })
  .strict();

/** Catalog references and skip reason, added later as optional keys (older protocols still validate). */
const exerciseRefs = {
  exercise_id: exerciseCodeSchema.optional(),
  replaced_with_id: exerciseCodeSchema.optional(),
  skip_reason: z.enum(SKIP_REASONS).optional(),
  skip_note: optionalText(300),
  /** Pain during this exercise. */
  pain: optionalText(300),
  /** Added in the gym, not in the trainer's plan. */
  added: z.literal(true).optional(),
  /** Superset letter as really done (joined / split in the gym, or as planned). */
  superset: z.string().regex(/^[A-Z]$/).optional(),
  challenge: challengeResultSchema.optional(),
};

export const loggedSetSchema = z
  .object({
    kind: z.enum(["warmup", "working", "backoff", "drop", "amrap"]).default("working"),
    planned: z.union([plannedSetSchema, z.null()]).optional(),
    reps: z.number().int().min(0).max(200).nullable(),
    duration_s: z.number().int().min(0).max(7200).optional(),
    weight_kg: z.number().min(0).max(500).nullable(),
    rpe: z.number().min(1).max(10).nullable().optional(),
    rest_s: z.number().int().min(0).max(3600).nullable().optional(),
    rest_planned_s: z.number().int().min(0).max(900).optional(),
    note: optionalText(300),
    /** Planned set that was not done (reps and weight_kg are null). */
    skipped: z.literal(true).optional(),
    skip_reason: z.enum(SKIP_REASONS).optional(),
    issues: z.array(z.enum(SET_ISSUES)).max(3).optional(),
    /** Personal record: "weight" = heaviest for this many reps or more, "e1rm" = best estimated 1RM. */
    records: z.array(z.enum(["weight", "e1rm"])).max(2).optional(),
  })
  .strict();

export const loggedStrengthSchema = z
  .object({
    type: z.literal("strength"),
    name: z.string().trim().min(1).max(120),
    status: z.enum(["done", "partial", "skipped", "replaced"]),
    replaced_with: optionalText(120),
    ...exerciseRefs,
    /** My own plan for this exercise set up before the start; `planned` in sets stays the trainer's. */
    adjusted_sets: z.array(plannedSetSchema).max(20).optional(),
    sets: z.array(loggedSetSchema).max(30),
    notes: optionalText(500),
  })
  .strict();

export const loggedCardioSchema = z
  .object({
    type: z.literal("cardio"),
    name: z.string().trim().min(1).max(120),
    status: z.enum(["done", "partial", "skipped", "replaced"]),
    replaced_with: optionalText(120),
    ...exerciseRefs,
    duration_min: z.number().min(0).max(600).nullable(),
    distance_km: z.number().min(0).max(300).nullable().optional(),
    avg_hr: z.number().int().min(30).max(230).nullable().optional(),
    max_hr: z.number().int().min(30).max(230).nullable().optional(),
    rest_s: z.number().int().min(0).max(3600).nullable().optional(),
    notes: optionalText(500),
  })
  .strict();

export const protocolSchema = z
  .object({
    schema: z.literal(PROTOCOL_SCHEMA_ID),
    workout_title: z.string().trim().min(1).max(120),
    date: z.iso.date(),
    started_at: z.iso.datetime({ offset: true }),
    finished_at: z.iso.datetime({ offset: true }),
    duration_min: z.number().int().min(0).max(600),
    days_since_last: z.number().int().min(0).nullable(),
    checkin: z
      .object({
        sleep: score,
        energy: score,
        soreness: score,
        pain: optionalText(300),
        note: optionalText(500),
        body_weight_kg: z.number().min(20).max(300).optional(),
      })
      .strict(),
    /**
     * Readiness 0–100 with its source (today "checkin", later "watch"). Sources are never mixed:
     * baseline = my average from the same source before this workout. Informative only.
     */
    readiness: z
      .object({
        score: z.number().int().min(0).max(100),
        source: z.enum(["checkin", "watch"]),
        baseline: z.number().int().min(0).max(100).nullable(),
        diff_vs_baseline: z.number().int().min(-100).max(100).nullable(),
      })
      .strict()
      .optional(),
    exercises: z.array(z.discriminatedUnion("type", [loggedStrengthSchema, loggedCardioSchema])),
    rest_summary: z
      .object({
        between_sets_avg_s: z.number().int().min(0).nullable(),
        between_exercises_avg_s: z.number().int().min(0).nullable(),
        total_min: z.number().int().min(0),
      })
      .strict()
      .optional(),
    session_rpe: z.number().min(1).max(10).nullable(),
    /** Training load = session_rpe × duration_min (AU); null without session_rpe. */
    session_load: z.number().int().min(0).nullable().optional(),
    notes: optionalText(2000),
    /** Game summary of this workout (XP, level, new badges); only informative, never a reason to change the plan. */
    game: z
      .object({
        xp: z.number().int().min(0),
        level: z.number().int().min(1),
        title: z.string(),
        total_xp: z.number().int().min(0),
        streak_weeks: z.number().int().min(0),
        badges: z.array(z.object({ code: z.string(), name: z.string() }).strict()),
        /** Muscle groups trained in the workout: group XP gained, level and rank after it, whether it levelled up. */
        muscle_groups: z
          .array(
            z
              .object({
                group: z.string(),
                label: z.string(),
                xp: z.number().int().min(0),
                level: z.number().int().min(0),
                title: z.string(),
                level_up: z.boolean(),
              })
              .strict(),
          )
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export type LoggedSet = z.infer<typeof loggedSetSchema>;
export type LoggedExercise = z.infer<typeof loggedStrengthSchema> | z.infer<typeof loggedCardioSchema>;
export type Protocol = z.infer<typeof protocolSchema>;
