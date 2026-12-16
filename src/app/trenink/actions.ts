"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { plannedWorkoutSchema } from "@/lib/schemas/plan";
import { describeSessionError } from "@/lib/data/workout-sessions";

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
  });
  if (!checkin.success) return { error: "Vyplň spánek, energii a svalovku (1–5)." };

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

  const { error: exercisesError } = await supabase.from("session_exercises").insert(
    workout.data.exercises.map((ex, i) => ({
      user_id: user.id,
      session_id: session.id,
      plan_index: i,
      sort_order: i,
      type: ex.type,
      name: ex.name,
    })),
  );
  if (exercisesError) {
    await supabase.from("workout_sessions").delete().eq("id", session.id);
    return { error: describeSessionError(exercisesError) };
  }

  await supabase.from("planned_workouts").update({ status: "in_progress" }).eq("id", planned.id);

  revalidatePath("/");
  redirect("/trenink");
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
    replacedWith: z.string().trim().max(120).nullable(),
    skipped: z.boolean(),
    notes: z.string().trim().max(500).nullable(),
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

/** Replace with another exercise, skip, notes or cardio results. */
export async function updateExercise(id: string, patch: ExercisePatch): Promise<ActionResult> {
  await requireUser();
  const parsed = exercisePatchSchema.safeParse(patch);
  if (!uuid.safeParse(id).success || !parsed.success) return fail("Neplatná data cviku.");
  const p = parsed.data;

  const row: Record<string, unknown> = {};
  if (p.replacedWith !== undefined) row.replaced_with = p.replacedWith || null;
  if (p.skipped !== undefined) row.skipped = p.skipped;
  if (p.notes !== undefined) row.notes = p.notes || null;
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

/** Cancels the running workout. Logged sets stay, the workout goes back to the queue. */
export async function abandonWorkout(sessionId: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(sessionId).success) return fail("Neplatný trénink.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_sessions")
    .update({ status: "abandoned", finished_at: new Date().toISOString() })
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
