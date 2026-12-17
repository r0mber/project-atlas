"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  plannedExerciseSchema,
  plannedSetSchema,
  plannedWorkoutSchema,
  type PlannedExercise,
  type PlannedSet,
} from "@/lib/schemas/plan";
import { SET_ISSUES, SKIP_REASONS } from "@/lib/schemas/protocol";
import { describeSessionError } from "@/lib/data/workout-sessions";
import { resolvePlanned } from "@/lib/exercises/catalog";

export type ActionResult = { ok: true } | { ok: false; error: string };

const fail = (error: string): ActionResult => ({ ok: false, error });
const uuid = z.uuid();

// --- Start ---------------------------------------------------------------------

const score = z.coerce.number().int().min(1).max(5);
const checkinSchema = z.object({
  sleep: score,
  energy: score,
  soreness: score,
  pain: z.string().trim().max(300).optional(),
  note: z.string().trim().max(500).optional(),
  body_weight_kg: z.coerce.number().min(20).max(300).optional(),
});

export type StartState = { error?: string };

/** Check-in done: creates the session and its exercises, then opens workout mode. */
export async function startWorkout(_prev: StartState, formData: FormData): Promise<StartState> {
  const user = await requireUser();
  const plannedId = uuid.safeParse(formData.get("planned_id"));
  if (!plannedId.success) return { error: "Neznámý trénink." };

  const checkin = checkinSchema.safeParse({
    sleep: formData.get("sleep"),
    energy: formData.get("energy"),
    soreness: formData.get("soreness"),
    pain: formData.get("pain") || undefined,
    note: formData.get("note") || undefined,
    body_weight_kg: String(formData.get("body_weight_kg") ?? "").trim().replace(",", ".") || undefined,
  });
  if (!checkin.success) {
    return {
      error: checkin.error.issues.some((i) => i.path[0] === "body_weight_kg")
        ? "Tělesná váha musí být číslo od 20 do 300 kg (nebo nech prázdné)."
        : "Vyplň spánek, energii a svalovku (1–5).",
    };
  }

  const supabase = await createClient();

  // Only one running workout at a time: continue the one that is already running.
  const { data: active, error: activeError } = await supabase
    .from("workout_sessions")
    .select("id")
    .eq("status", "in_progress")
    .maybeSingle();
  if (activeError) return { error: describeSessionError(activeError) };
  if (active) redirect("/trenink");

  const { data: planned, error: plannedError } = await supabase
    .from("planned_workouts")
    .select("id, title, workout, status")
    .eq("id", plannedId.data)
    .maybeSingle();
  if (plannedError) return { error: describeSessionError(plannedError) };
  if (!planned || planned.status !== "queued") return { error: "Tenhle trénink už ve frontě není." };

  const workout = plannedWorkoutSchema.safeParse(planned.workout);
  if (!workout.success) return { error: "Trénink má neplatný formát." };

  // Pair every exercise with the catalog (by code; plans imported before the catalog by name).
  const { data: catalog, error: catalogError } = await supabase
    .from("exercises")
    .select("id, code, name, aliases, type, archived")
    .limit(2000);
  if (catalogError) return { error: describeSessionError(catalogError) };
  const resolved = workout.data.exercises.map((ex) => resolvePlanned(catalog ?? [], ex));

  // Order, supersets, own sets and added exercises chosen in the plan review before the start (optional).
  const layout = parseLayout(formData.get("layout"), workout.data.exercises.length);
  const position = new Map<number, { order: number; superset: string | null; sets?: PlannedSet[] }>();
  const added: { order: number; superset: string | null; exercise: { id: string; name: string }; plan: PlannedExercise }[] = [];
  for (const [i, l] of (layout ?? []).entries()) {
    if ("plan_index" in l) {
      position.set(l.plan_index, { order: i, superset: l.superset, sets: l.sets });
      continue;
    }
    const exercise = (catalog ?? []).find((e) => e.id === l.added.exercise_id);
    // Only exercises from my catalog, with a plan of the same type.
    if (!exercise || exercise.type !== l.added.plan.type) continue;
    added.push({
      order: i,
      superset: l.superset,
      exercise,
      plan: { ...l.added.plan, exercise_id: exercise.code, name: exercise.name },
    });
  }

  const { data: session, error: sessionError } = await supabase
    .from("workout_sessions")
    .insert({
      user_id: user.id,
      planned_workout_id: planned.id,
      title: planned.title,
      workout: workout.data,
      checkin: checkin.data,
    })
    .select("id")
    .single();
  if (sessionError) return { error: describeSessionError(sessionError) };

  const { error: exercisesError } = await supabase.from("session_exercises").insert([
    ...workout.data.exercises.map((ex, i) => ({
      user_id: user.id,
      session_id: session.id,
      plan_index: i,
      sort_order: position.get(i)?.order ?? i,
      superset: position.get(i)?.superset ?? null,
      adjusted_plan: ex.type === "strength" && position.get(i)?.sets ? { ...ex, sets: position.get(i)!.sets } : null,
      type: ex.type,
      name: resolved[i]?.name ?? ex.name,
      exercise_id: resolved[i]?.id ?? null,
    })),
    // Added before the start: like an exercise added in the gym (no plan_index, own plan).
    ...added.map((a) => ({
      user_id: user.id,
      session_id: session.id,
      plan_index: null,
      added_plan: a.plan,
      sort_order: a.order,
      superset: a.superset,
      type: a.plan.type,
      name: a.exercise.name,
      exercise_id: a.exercise.id,
    })),
  ]);
  if (exercisesError) {
    await supabase.from("workout_sessions").delete().eq("id", session.id);
    return { error: describeSessionError(exercisesError) };
  }

  await supabase.from("planned_workouts").update({ status: "in_progress" }).eq("id", planned.id);

  revalidatePath("/");
  redirect("/trenink");
}

const layoutSchema = z
  .array(
    z.union([
      z.object({
        plan_index: z.number().int().min(0),
        superset: z.string().max(10).nullable(),
        /** My own sets for a strength exercise (the trainer's plan stays as it is). */
        sets: z.array(plannedSetSchema).min(1).max(20).optional(),
      }),
      /** Exercise added before the start (not in the trainer's plan). */
      z.object({
        added: z.object({ exercise_id: uuid, plan: plannedExerciseSchema }),
        superset: z.string().regex(/^[A-Z]$/).nullable(),
      }),
    ]),
  )
  .max(80);

/**
 * Entries in the new order: every plan exercise once (`plan_index`) plus up to 20 added ones;
 * null when missing or the plan exercises are not a permutation of the plan.
 */
function parseLayout(raw: FormDataEntryValue | null, count: number) {
  if (typeof raw !== "string" || !raw) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = layoutSchema.safeParse(json);
  if (!parsed.success) return null;
  const planned = parsed.data.flatMap((l) => ("plan_index" in l ? [l.plan_index] : []));
  if (planned.length !== count || parsed.data.length - count > 20) return null;
  const seen = new Set(planned);
  if (seen.size !== count || [...seen].some((i) => i >= count)) return null;
  return parsed.data;
}

// --- Sets ----------------------------------------------------------------------

const setSchema = z.object({
  id: uuid,
  sessionId: uuid,
  exerciseId: uuid,
  plannedIndex: z.number().int().min(0).max(19).nullable(),
  kind: z.enum(["warmup", "working", "backoff", "drop", "amrap"]),
  reps: z.number().int().min(0).max(200).nullable(),
  durationS: z.number().int().min(0).max(7200).nullable(),
  weightKg: z.number().min(0).max(500).nullable(),
  rpe: z.number().min(1).max(10).nullable(),
  note: z.string().trim().max(300).nullable(),
  completedAt: z.iso.datetime({ offset: true }),
  skipped: z.boolean().default(false),
  skipReason: z.enum(SKIP_REASONS).nullable().default(null),
  issues: z.array(z.enum(SET_ISSUES)).max(3).default([]),
});

export type SetInput = z.input<typeof setSchema>;

/** Saves a logged set. Insert or update by id, so retrying after a network error is safe. */
export async function saveSet(input: SetInput): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = setSchema.safeParse(input);
  if (!parsed.success) return fail("Neplatná data série.");
  const s = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("session_sets").upsert({
    id: s.id,
    user_id: user.id,
    session_id: s.sessionId,
    exercise_id: s.exerciseId,
    planned_index: s.plannedIndex,
    kind: s.kind,
    reps: s.reps,
    duration_s: s.durationS,
    weight_kg: s.weightKg,
    rpe: s.rpe,
    note: s.note || null,
    completed_at: s.completedAt,
    skipped: s.skipped,
    skip_reason: s.skipped ? s.skipReason : null,
    issues: s.skipped ? [] : [...new Set(s.issues)],
  });
  return error ? fail(describeSessionError(error)) : { ok: true };
}

export async function deleteSet(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("Neplatná série.");
  const supabase = await createClient();
  const { error } = await supabase.from("session_sets").delete().eq("id", id);
  return error ? fail(describeSessionError(error)) : { ok: true };
}

// --- Exercises -----------------------------------------------------------------

const exercisePatchSchema = z
  .object({
    /** Replace with a catalog exercise and its planned sets; null = back to the plan. */
    replacement: z
      .object({ exerciseId: uuid, name: z.string().trim().min(1).max(120), plan: plannedExerciseSchema })
      .nullable(),
    skipped: z.boolean(),
    skipReason: z.enum(SKIP_REASONS).nullable(),
    skipNote: z.string().trim().max(300).nullable(),
    pain: z.string().trim().max(300).nullable(),
    notes: z.string().trim().max(500).nullable(),
    /** The coach's challenge was shown (stores the time on the server). */
    challengeRevealed: z.literal(true),
    /** Manual challenge: confirmed done (true), not done (false) or undecided (null). */
    challengeManual: z.boolean().nullable(),
    cardio: z.object({
      durationMin: z.number().min(0).max(600).nullable(),
      distanceKm: z.number().min(0).max(300).nullable(),
      avgHr: z.number().int().min(30).max(230).nullable(),
      maxHr: z.number().int().min(30).max(230).nullable(),
      doneAt: z.iso.datetime({ offset: true }).nullable(),
    }),
  })
  .partial();

export type ExercisePatch = z.input<typeof exercisePatchSchema>;

/** Replace with another exercise, skip (with a reason), notes or cardio results. */
export async function updateExercise(id: string, patch: ExercisePatch): Promise<ActionResult> {
  await requireUser();
  const parsed = exercisePatchSchema.safeParse(patch);
  if (!uuid.safeParse(id).success || !parsed.success) return fail("Neplatná data cviku.");
  const p = parsed.data;

  const row: Record<string, unknown> = {};
  if (p.replacement !== undefined) {
    row.replaced_with = p.replacement?.name ?? null;
    row.replaced_exercise_id = p.replacement?.exerciseId ?? null;
    row.replacement = p.replacement?.plan ?? null;
  }
  if (p.skipped !== undefined) row.skipped = p.skipped;
  if (p.skipReason !== undefined) row.skip_reason = p.skipReason;
  if (p.skipNote !== undefined) row.skip_note = p.skipNote || null;
  if (p.pain !== undefined) row.pain = p.pain || null;
  if (p.notes !== undefined) row.notes = p.notes || null;
  if (p.challengeRevealed) row.challenge_revealed_at = new Date().toISOString();
  if (p.challengeManual !== undefined) row.challenge_manual = p.challengeManual;
  if (p.cardio) {
    row.duration_min = p.cardio.durationMin;
    row.distance_km = p.cardio.distanceKm;
    row.avg_hr = p.cardio.avgHr;
    row.max_hr = p.cardio.maxHr;
    row.cardio_done_at = p.cardio.doneAt;
  }
  if (!Object.keys(row).length) return { ok: true };

  const supabase = await createClient();
  const { error } = await supabase.from("session_exercises").update(row).eq("id", id);
  return error ? fail(describeSessionError(error)) : { ok: true };
}

/** New order of exercises (e.g. the squat rack is taken, so another exercise goes first). */
export async function reorderExercises(sessionId: string, orderedIds: string[]): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(sessionId).success || !z.array(uuid).max(40).safeParse(orderedIds).success) {
    return fail("Neplatné pořadí.");
  }
  const supabase = await createClient();
  const results = await Promise.all(
    orderedIds.map((id, i) =>
      supabase.from("session_exercises").update({ sort_order: i }).eq("id", id).eq("session_id", sessionId),
    ),
  );
  const error = results.find((r) => r.error)?.error;
  return error ? fail(describeSessionError(error)) : { ok: true };
}

const addExerciseSchema = z.object({
  /** Generated by the app, so a retry after a network error is safe. */
  id: uuid,
  sessionId: uuid,
  /** Catalog exercise. */
  exerciseId: uuid,
  name: z.string().trim().min(1).max(120),
  plan: plannedExerciseSchema,
  sortOrder: z.number().int().min(0).max(100),
});

export type AddExerciseInput = z.input<typeof addExerciseSchema>;

/** Adds an exercise that is not in the trainer's plan (e.g. a plank at the end). */
export async function addExercise(input: AddExerciseInput): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = addExerciseSchema.safeParse(input);
  if (!parsed.success) return fail("Neplatná data cviku.");
  const a = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("session_exercises").upsert({
    id: a.id,
    user_id: user.id,
    session_id: a.sessionId,
    plan_index: null,
    added_plan: a.plan,
    sort_order: a.sortOrder,
    type: a.plan.type,
    name: a.name,
    exercise_id: a.exerciseId,
  });
  return error ? fail(describeSessionError(error)) : { ok: true };
}

/** Removes an exercise added in the gym (only those; planned ones are skipped instead). Its sets go too. */
export async function removeAddedExercise(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("Neplatný cvik.");
  const supabase = await createClient();
  const { error } = await supabase.from("session_exercises").delete().eq("id", id).is("plan_index", null);
  return error ? fail(describeSessionError(error)) : { ok: true };
}

/** Supersets joined or split in the gym: new letter per exercise (null = not in a superset). */
export async function setSupersets(
  sessionId: string,
  changes: { id: string; group: string | null }[],
): Promise<ActionResult> {
  await requireUser();
  const schema = z.array(z.object({ id: uuid, group: z.string().regex(/^[A-Z]$/).nullable() })).max(40);
  if (!uuid.safeParse(sessionId).success || !schema.safeParse(changes).success) return fail("Neplatné supersérie.");
  const supabase = await createClient();
  const results = await Promise.all(
    changes.map((c) =>
      supabase
        .from("session_exercises")
        // "" = split in the gym (null would mean "as planned").
        .update({ superset: c.group ?? "" })
        .eq("id", c.id)
        .eq("session_id", sessionId),
    ),
  );
  const error = results.find((r) => r.error)?.error;
  return error ? fail(describeSessionError(error)) : { ok: true };
}

// --- Finish / cancel -----------------------------------------------------------

const finishSchema = z.object({
  sessionId: uuid,
  sessionRpe: z.number().min(1).max(10).nullable(),
  notes: z.string().trim().max(2000).nullable(),
});

export async function finishWorkout(input: z.input<typeof finishSchema>): Promise<ActionResult> {
  await requireUser();
  const parsed = finishSchema.safeParse(input);
  if (!parsed.success) return fail("Neplatná data.");
  const { sessionId, sessionRpe, notes } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_sessions")
    .update({ status: "done", finished_at: new Date().toISOString(), session_rpe: sessionRpe, notes: notes || null })
    .eq("id", sessionId)
    .eq("status", "in_progress")
    .select("planned_workout_id")
    .maybeSingle();
  if (error) return fail(describeSessionError(error));
  if (data?.planned_workout_id) {
    await supabase.from("planned_workouts").update({ status: "done" }).eq("id", data.planned_workout_id);
  }

  revalidatePath("/");
  revalidatePath("/historie");
  redirect(`/historie/${sessionId}?hotovo=1`);
}

/**
 * Cancels the running workout: the session and everything logged in it is deleted
 * (session_exercises and session_sets cascade), the workout goes back to the queue.
 */
export async function abandonWorkout(sessionId: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(sessionId).success) return fail("Neplatný trénink.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_sessions")
    .delete()
    .eq("id", sessionId)
    .eq("status", "in_progress")
    .select("planned_workout_id")
    .maybeSingle();
  if (error) return fail(describeSessionError(error));
  if (data?.planned_workout_id) {
    await supabase.from("planned_workouts").update({ status: "queued" }).eq("id", data.planned_workout_id);
  }

  revalidatePath("/");
  redirect("/");
}
