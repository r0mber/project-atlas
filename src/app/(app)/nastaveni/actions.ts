"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { describeGameError } from "@/lib/data/game";
import { MAX_PAUSES, PAUSE_WINDOW } from "@/lib/game/levels";
import { MUSCLE_GROUPS } from "@/lib/exercises/catalog";
import { addDays, todayKey, weekStart } from "@/lib/progress/dates";

export type SettingsResult = { ok: true } | { ok: false; error: string };

const settingsSchema = z.object({
  weekly_target: z.number().int().min(1).max(5),
  game_enabled: z.boolean(),
  hidden_groups: z.array(z.enum(Object.keys(MUSCLE_GROUPS) as [string, ...string[]])).max(20),
});

function refresh() {
  for (const path of ["/", "/profil", "/nastaveni"]) revalidatePath(path);
  revalidatePath("/historie", "layout");
}

/** Saves the game settings (weekly target, game on/off, groups left out of the game). */
export async function saveGameSettings(input: z.input<typeof settingsSchema>): Promise<SettingsResult> {
  const user = await requireUser();
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Neplatné nastavení." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("user_settings")
    .upsert({ user_id: user.id, ...parsed.data, updated_at: new Date().toISOString() });
  if (error) return { ok: false, error: describeGameError(error) };
  refresh();
  return { ok: true };
}

/** Marks (or unmarks) the current week as a pause: the streak neither breaks nor grows. */
export async function setWeekPause(paused: boolean): Promise<SettingsResult> {
  const user = await requireUser();
  const supabase = await createClient();
  const week = weekStart(todayKey());
  if (!paused) {
    const { error } = await supabase.from("week_pauses").delete().eq("week_start", week);
    if (error) return { ok: false, error: describeGameError(error) };
    refresh();
    return { ok: true };
  }
  const from = addDays(week, -7 * (PAUSE_WINDOW - 1));
  const { count, error: countError } = await supabase
    .from("week_pauses")
    .select("week_start", { count: "exact", head: true })
    .gte("week_start", from)
    .lt("week_start", week);
  if (countError) return { ok: false, error: describeGameError(countError) };
  if ((count ?? 0) >= MAX_PAUSES) {
    return { ok: false, error: `Pauzu jde dát nejvýš ${MAX_PAUSES}× za ${PAUSE_WINDOW} týdnů.` };
  }
  const { error } = await supabase.from("week_pauses").upsert({ user_id: user.id, week_start: week });
  if (error) return { ok: false, error: describeGameError(error) };
  refresh();
  return { ok: true };
}
