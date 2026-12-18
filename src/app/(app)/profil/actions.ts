"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDays, todayKey } from "@/lib/progress/dates";

export type WeightResult = { ok: true } | { ok: false; error: string };

export type MeasurementInput = {
  /** YYYY-MM-DD (Europe/Prague); missing = today. */
  day?: string;
  /** Optional when another value (e.g. waist) is entered. */
  kg?: number;
  waistCm?: number;
  muscleKg?: number;
  fatPct?: number;
  fatKg?: number;
  waterKg?: number;
  bmi?: number;
  bmrKcal?: number;
};

const r1 = (v: number) => Math.round(v * 10) / 10;
const opt = (min: number, max: number, label: string) =>
  z.number().min(min, `${label}: zadej ${min}–${max}.`).max(max, `${label}: zadej ${min}–${max}.`).optional();

const schema = z.object({
  day: z.iso.date().optional(),
  kg: z.number().min(30, "Zadej váhu mezi 30 a 300 kg.").max(300, "Zadej váhu mezi 30 a 300 kg.").optional(),
  waistCm: opt(50, 150, "Obvod pasu"),
  muscleKg: opt(5, 150, "Kosterní svaly"),
  fatPct: opt(2, 75, "Tuk v %"),
  fatKg: opt(1, 200, "Tuk v kg"),
  waterKg: opt(5, 150, "Tělesná voda"),
  bmi: opt(10, 80, "BMI"),
  bmrKcal: opt(500, 5000, "Bazální metabolismus"),
});

const MISSING_TABLE = new Set(["42P01", "PGRST205"]);
const MISSING_COLUMN = new Set(["42703", "PGRST204"]);

/**
 * Saves a morning measurement: weight, waist and body composition from the watch, each optional (at least one value).
 * One entry per day: a second entry on the same day updates it; empty optional fields keep earlier values.
 */
export async function saveMeasurement(input: MeasurementInput): Promise<WeightResult> {
  const user = await requireUser();
  const parsed = schema.safeParse({
    ...input,
    kg: input.kg === undefined ? undefined : r1(input.kg),
    waistCm: input.waistCm === undefined ? undefined : r1(input.waistCm),
    muscleKg: input.muscleKg === undefined ? undefined : r1(input.muscleKg),
    fatPct: input.fatPct === undefined ? undefined : r1(input.fatPct),
    fatKg: input.fatKg === undefined ? undefined : r1(input.fatKg),
    waterKg: input.waterKg === undefined ? undefined : r1(input.waterKg),
    bmi: input.bmi === undefined ? undefined : r1(input.bmi),
    bmrKcal: input.bmrKcal === undefined ? undefined : Math.round(input.bmrKcal),
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Zkontroluj zadané hodnoty." };
  const v = parsed.data;
  if (Object.entries(v).every(([k, x]) => k === "day" || x === undefined)) {
    return { ok: false, error: "Zadej aspoň jednu hodnotu, třeba váhu nebo obvod pasu." };
  }
  const today = todayKey();
  const day = v.day ?? today;
  if (day > today) return { ok: false, error: "Měření nemůže být v budoucnu." };
  if (day < addDays(today, -365)) return { ok: false, error: "Měření může být nejvýš rok staré." };

  const row: Record<string, unknown> = {
    user_id: user.id,
    day,
    // Today: now. An earlier day: that morning (06:00 UTC = 7–8 h in Prague), so it sorts before a workout check-in.
    measured_at: day === today ? new Date().toISOString() : `${day}T06:00:00Z`,
  };
  const columns = {
    kg: v.kg,
    waist_cm: v.waistCm,
    muscle_kg: v.muscleKg,
    fat_pct: v.fatPct,
    fat_kg: v.fatKg,
    water_kg: v.waterKg,
    bmi: v.bmi,
    bmr_kcal: v.bmrKcal,
  };
  for (const [k, val] of Object.entries(columns)) if (val !== undefined) row[k] = val;

  const supabase = await createClient();
  const { error } = await supabase.from("body_weights").upsert(row);
  if (error) {
    if (error.code && MISSING_TABLE.has(error.code)) {
      return { ok: false, error: "V databázi chybí tabulka pro váhu. Spusť v Supabase migraci 20261225000000_body_weights.sql." };
    }
    // Waist column missing, or kg still required (both from 20261227000000_waist.sql).
    if ((error.code && MISSING_COLUMN.has(error.code) && error.message.includes("waist")) || error.code === "23502") {
      return { ok: false, error: "V databázi chybí úprava pro obvod pasu. Spusť v Supabase migraci 20261227000000_waist.sql." };
    }
    if (error.code && MISSING_COLUMN.has(error.code)) {
      return {
        ok: false,
        error: "V databázi chybí sloupce pro složení těla. Spusť v Supabase migraci 20261226000000_body_composition.sql.",
      };
    }
    return { ok: false, error: `Chyba databáze: ${error.message}` };
  }
  revalidatePath("/profil");
  revalidatePath("/progres");
  return { ok: true };
}
