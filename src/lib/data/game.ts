import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { badgeSchema, type Badge } from "@/lib/game/badges";
import { computeGame, type GameSettings, type GameState } from "@/lib/game/engine";
import { DEFAULT_WEEKLY_TARGET } from "@/lib/game/levels";
import { todayKey } from "@/lib/progress/dates";
import { getCatalog } from "./exercises";
import { getAllFinishedSessions } from "./workout-sessions";

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const MISSING = new Set(["42P01", "PGRST205", "42703", "PGRST204"]);
export const GAME_MIGRATION = "20261224000000_gamifikace.sql";

export function describeGameError(error: { code?: string; message: string }) {
  if (error.code && MISSING.has(error.code)) {
    return `V databázi chybí tabulky pro gamifikaci. Spusť v Supabase migraci ${GAME_MIGRATION}.`;
  }
  return `Chyba databáze: ${error.message}`;
}

export const DEFAULT_SETTINGS: GameSettings = { weeklyTarget: DEFAULT_WEEKLY_TARGET, enabled: true, hiddenGroups: [] };

export async function getGameSettings(): Promise<Result<GameSettings>> {
  const { supabase } = await db();
  const { data, error } = await supabase
    .from("user_settings")
    .select("weekly_target, game_enabled, hidden_groups")
    .maybeSingle();
  if (error) return { ok: false, error: describeGameError(error) };
  if (!data) return { ok: true, value: DEFAULT_SETTINGS };
  return {
    ok: true,
    value: {
      weeklyTarget: data.weekly_target ?? DEFAULT_WEEKLY_TARGET,
      enabled: data.game_enabled ?? true,
      hiddenGroups: (data.hidden_groups ?? []) as string[],
    },
  };
}

export async function getPauses(): Promise<Result<string[]>> {
  const { supabase } = await db();
  const { data, error } = await supabase.from("week_pauses").select("week_start").order("week_start");
  if (error) return { ok: false, error: describeGameError(error) };
  return { ok: true, value: (data ?? []).map((r) => r.week_start as string) };
}

/** The badge catalog (active badges only, unless `all`). Rows that don't validate are left out. */
export async function getBadges(all = false): Promise<Result<(Badge & { createdBy: string; updatedAt: string })[]>> {
  const { supabase } = await db();
  let query = supabase
    .from("badges")
    .select("code, name, description, icon, tier, xp, hidden, active, rule, created_by, updated_at")
    .order("created_at")
    .order("code");
  if (!all) query = query.eq("active", true);
  const { data, error } = await query;
  if (error) return { ok: false, error: describeGameError(error) };
  const out: (Badge & { createdBy: string; updatedAt: string })[] = [];
  for (const r of data ?? []) {
    const parsed = badgeSchema.safeParse({
      code: r.code,
      name: r.name,
      description: r.description,
      icon: r.icon,
      tier: r.tier,
      xp: r.xp,
      hidden: r.hidden,
      active: r.active,
      rule: r.rule,
    });
    if (parsed.success) out.push({ ...parsed.data, createdBy: r.created_by, updatedAt: r.updated_at });
  }
  return { ok: true, value: out };
}

/**
 * The whole game state, computed from every finished workout. Cached per request,
 * so the dashboard, summary and profile can all ask for it.
 */
export const getGame = cache(async (): Promise<Result<GameState>> => {
  const [sessions, catalog, settings, pauses, badges] = await Promise.all([
    getAllFinishedSessions(),
    getCatalog(),
    getGameSettings(),
    getPauses(),
    getBadges(),
  ]);
  if (!sessions.ok) return sessions;
  if (!catalog.ok) return catalog;
  if (!settings.ok) return settings;
  if (!pauses.ok) return pauses;
  if (!badges.ok) return badges;
  return {
    ok: true,
    value: computeGame({
      sessions: sessions.value,
      catalog: catalog.value,
      settings: settings.value,
      pauses: pauses.value,
      badges: badges.value,
      today: todayKey(),
    }),
  };
});
