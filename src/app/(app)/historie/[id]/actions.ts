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

const timesSchema = z
  .object({
    id: z.uuid(),
    startedAt: z.iso.datetime({ offset: true }),
    finishedAt: z.iso.datetime({ offset: true }),
  })
  .refine((t) => Date.parse(t.finishedAt) > Date.parse(t.startedAt), { message: "Konec musí být po začátku." })
  .refine((t) => Date.parse(t.finishedAt) - Date.parse(t.startedAt) <= 10 * 3600_000, {
    message: "Trénink může trvat nejvýš 10 hodin.",
  })
  .refine((t) => Date.parse(t.finishedAt) <= Date.now() + 5 * 60_000, { message: "Konec nemůže být v budoucnu." });

export type TimesResult = { ok: true } | { ok: false; error: string };

/** Fixes the start and end of a finished workout (forgot to tap Dokončit, started the app late). */
export async function updateSessionTimes(input: z.input<typeof timesSchema>): Promise<TimesResult> {
  await requireUser();
  const parsed = timesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Neplatný čas." };
  const { id, startedAt, finishedAt } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_sessions")
    .update({ started_at: startedAt, finished_at: finishedAt })
    .eq("id", id)
    .eq("status", "done")
    .select("id");
  if (error) return { ok: false, error: describeSessionError(error) };
  if (!data?.length) return { ok: false, error: "Trénink se nenašel." };

  revalidatePath("/", "layout");
  return { ok: true };
}

const rpeSchema = z.object({ id: z.uuid(), sessionRpe: z.number().int().min(1).max(10).nullable() });

/** Sets (or clears) the RPE of a whole finished workout, e.g. entered 10–30 minutes after the end. */
export async function updateSessionRpe(input: z.input<typeof rpeSchema>): Promise<TimesResult> {
  await requireUser();
  const parsed = rpeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "RPE musí být 1–10." };
  const { id, sessionRpe } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_sessions")
    .update({ session_rpe: sessionRpe })
    .eq("id", id)
    .eq("status", "done")
    .select("id");
  if (error) return { ok: false, error: describeSessionError(error) };
  if (!data?.length) return { ok: false, error: "Trénink se nenašel." };

  revalidatePath("/", "layout");
  return { ok: true };
}
