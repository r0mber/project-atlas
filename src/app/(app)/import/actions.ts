"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { queuePlan } from "@/lib/data/queue-plan";
import { createClient } from "@/lib/supabase/server";

export type ImportState = { errors?: string[] };

/** Validates the plan again on the server and appends its workouts to the queue. */
export async function importPlan(_prev: ImportState, formData: FormData): Promise<ImportState> {
  await requireUser();
  const mode = formData.get("mode") === "replace" ? "replace" : "append";
  const result = await queuePlan(String(formData.get("plan") ?? ""), mode);
  if (!result.ok) return { errors: result.errors };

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
