import "server-only";
import { db } from "@/lib/db";
import { describeDbError } from "@/lib/data/planned-workouts";
import { getCatalog } from "@/lib/data/exercises";
import { checkPlanAgainstCatalog } from "@/lib/exercises/plan-check";
import { PLAN_SCHEMA_ID, parsePlan } from "@/lib/schemas/plan";

export type QueueMode = "append" | "replace";

export type QueuePlanResult =
  | { ok: true; queued: { id: string; title: string; position: number }[]; newExercises: string[]; replaced: number }
  | { ok: false; errors: string[] };

/**
 * Validates a plan (atlas.plan/v1 JSON) and appends its workouts to the queue.
 * Shared by the import page and the coach's MCP tool.
 * `replace` first takes the queued workouts off the queue (kept as "skipped", nothing is deleted).
 */
export async function queuePlan(raw: string, mode: QueueMode): Promise<QueuePlanResult> {
  const { supabase, user } = await db();
  const parsed = parsePlan(raw);
  if (!parsed.ok) return { ok: false, errors: parsed.errors };

  // Every exercise must be in the catalog (číselník); new ones come in `new_exercises`.
  const catalog = await getCatalog();
  if (!catalog.ok) return { ok: false, errors: [catalog.error] };
  const result = checkPlanAgainstCatalog(parsed.plan, catalog.value);
  if (!result.ok) return { ok: false, errors: result.errors };

  if (result.toAdd.length) {
    const { error } = await supabase.from("exercises").insert(
      result.toAdd.map((e) => ({
        user_id: user.id,
        code: e.exercise_id,
        name: e.name,
        type: e.type,
        muscle_group: e.muscle_group,
        equipment: e.equipment,
      })),
    );
    if (error) return { ok: false, errors: [describeDbError(error)] };
  }

  let replaced = 0;
  if (mode === "replace") {
    const { data, error } = await supabase
      .from("planned_workouts")
      .update({ status: "skipped" })
      .eq("user_id", user.id)
      .eq("status", "queued")
      .select("id");
    if (error) return { ok: false, errors: [describeDbError(error)] };
    replaced = data?.length ?? 0;
  }

  const { data: last, error: lastError } = await supabase
    .from("planned_workouts")
    .select("position")
    .eq("user_id", user.id)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastError) return { ok: false, errors: [describeDbError(lastError)] };

  const start = (last?.position ?? 0) + 1;
  const rows = result.plan.workouts.map((workout, i) => ({
    user_id: user.id,
    position: start + i,
    title: workout.title,
    workout,
    trainer_note: result.plan.trainer_note ?? null,
    plan_schema: PLAN_SCHEMA_ID,
  }));

  const { data: inserted, error } = await supabase
    .from("planned_workouts")
    .insert(rows)
    .select("id, title, position");
  if (error) return { ok: false, errors: [describeDbError(error)] };

  return {
    ok: true,
    queued: (inserted ?? []).sort((a, b) => a.position - b.position),
    newExercises: result.toAdd.map((e) => `${e.exercise_id} (${e.name})`),
    replaced,
  };
}

export type UpdateQueuedResult = { ok: true; title: string } | { ok: false; errors: string[] };

/**
 * Replaces the plan of one queued workout (e.g. the coach adjusts it for a sore shoulder).
 * The workout is checked like an import; new exercises must be in the catalog first.
 */
export async function updateQueuedWorkout(queueId: string, rawWorkout: string): Promise<UpdateQueuedResult> {
  const { supabase, user } = await db();
  let workout: unknown;
  try {
    workout = JSON.parse(rawWorkout);
  } catch {
    return { ok: false, errors: ["workout is not valid JSON."] };
  }
  const parsed = parsePlan(JSON.stringify({ schema: PLAN_SCHEMA_ID, workouts: [workout] }));
  if (!parsed.ok) return { ok: false, errors: parsed.errors };

  const catalog = await getCatalog();
  if (!catalog.ok) return { ok: false, errors: [catalog.error] };
  const result = checkPlanAgainstCatalog(parsed.plan, catalog.value);
  if (!result.ok) return { ok: false, errors: result.errors };

  const checked = result.plan.workouts[0];
  const { data, error } = await supabase
    .from("planned_workouts")
    .update({ workout: checked, title: checked.title })
    .eq("id", queueId)
    .eq("user_id", user.id)
    .eq("status", "queued")
    .select("id");
  if (error) return { ok: false, errors: [describeDbError(error)] };
  if (!data?.length) return { ok: false, errors: ["No queued workout with this queue_id (already started or removed?)."] };
  return { ok: true, title: checked.title };
}
