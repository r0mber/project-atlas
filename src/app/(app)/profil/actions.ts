"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayKey } from "@/lib/progress/dates";

export type WeightResult = { ok: true } | { ok: false; error: string };

const kgSchema = z.number().min(30).max(300);

/** Saves today's body weight; a second entry on the same day replaces the first. */
export async function saveBodyWeight(kg: number): Promise<WeightResult> {
  const user = await requireUser();
  const parsed = kgSchema.safeParse(Math.round(kg * 10) / 10);
  if (!parsed.success) return { ok: false, error: "Zadej váhu mezi 30 a 300 kg." };
  const supabase = await createClient();
  const { error } = await supabase.from("body_weights").upsert({
    user_id: user.id,
    day: todayKey(),
    kg: parsed.data,
    measured_at: new Date().toISOString(),
  });
  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") {
      return { ok: false, error: "V databázi chybí tabulka pro váhu. Spusť v Supabase migraci 20261225000000_body_weights.sql." };
    }
    return { ok: false, error: `Chyba databáze: ${error.message}` };
  }
  revalidatePath("/profil");
  revalidatePath("/progres");
  return { ok: true };
}
