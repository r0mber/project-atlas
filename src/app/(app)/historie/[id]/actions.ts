"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { describeSessionError } from "@/lib/data/workout-sessions";
import { createClient } from "@/lib/supabase/server";

export type DeleteState = { error?: string };

/** Deletes a finished workout; its exercises and sets go with it (on delete cascade). */
export async function deleteSession(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  await requireUser();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: "Neplatný trénink." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_sessions")
    .delete()
    .eq("id", id.data)
    .eq("status", "done")
    .select("id");
  if (error) return { error: describeSessionError(error) };
  if (!data?.length) return { error: "Trénink se nepodařilo smazat (nenašel se nebo už je smazaný)." };

  revalidatePath("/", "layout");
  redirect("/historie?smazano=1");
}
