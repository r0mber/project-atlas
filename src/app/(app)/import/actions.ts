"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { describeDbError } from "@/lib/data/planned-workouts";
import { createClient } from "@/lib/supabase/server";
import { PLAN_SCHEMA_ID, parsePlan } from "@/lib/schemas/plan";

export type ImportState = { errors?: string[] };

/** Validates the plan again on the server and appends its workouts to the queue. */
export async function importPlan(_prev: ImportState, formData: FormData): Promise<ImportState> {
  const user = await requireUser();
  const result = parsePlan(String(formData.get("plan") ?? ""));
  if (!result.ok) return { errors: result.errors };

  const mode = formData.get("mode") === "replace" ? "replace" : "append";
  const supabase = await createClient();

  if (mode === "replace") {
    const { error } = await supabase
      .from("planned_workouts")
      .update({ status: "skipped" })
      .eq("status", "queued");
    if (error) return { errors: [describeDbError(error)] };
  }

  const { data: last, error: lastError } = await supabase
    .from("planned_workouts")
    .select("position")
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastError) return { errors: [describeDbError(lastError)] };

  const start = (last?.position ?? 0) + 1;
  const rows = result.plan.workouts.map((workout, i) => ({
    user_id: user.id,
    position: start + i,
    title: workout.title,
    workout,
    trainer_note: result.plan.trainer_note ?? null,
    plan_schema: PLAN_SCHEMA_ID,
  }));

  const { error } = await supabase.from("planned_workouts").insert(rows);
  if (error) return { errors: [describeDbError(error)] };

  revalidatePath("/");
  redirect("/");
}

/** Removes a workout from the queue (kept in the table as "skipped"). */
export async function removeFromQueue(formData: FormData) {
  await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const supabase = await createClient();
  // RLS limits this to the user's own rows.
  await supabase.from("planned_workouts").update({ status: "skipped" }).eq("id", id).eq("status", "queued");
  revalidatePath("/");
}
