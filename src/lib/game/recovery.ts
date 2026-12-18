import type { GameState } from "./engine";
import { GROUP_XP_PER_SET, groupTitleOf } from "./levels";
import type { MapGroup } from "./body-paths";

/**
 * Recovery of the muscle groups for the muscle map (US42). Pure.
 * A rough rule of thumb, not physiology: a group needs 36 h + 4 h per work set of its last workout,
 * between 48 and 96 h. In the first 40 % of that it counts as freshly loaded.
 */

export const MAP_GROUPS: MapGroup[] = ["chest", "back", "shoulders", "arms", "legs", "glutes", "core"];

export type RecoveryStatus = "loaded" | "recovering" | "ready" | "neglected" | "never";

export type MapGroupState = {
  group: MapGroup;
  label: string;
  hidden: boolean;
  level: number;
  title: string;
  nextTitle: string;
  intoLevel: number;
  levelSize: number;
  /** Work sets still needed for the next level. */
  setsToNext: number;
  totalSets: number;
  /** Work sets in the last 7 days. */
  weekSets: number;
  status: RecoveryStatus;
  /** 0–1 */
  recovery: number;
  /** Hours until recovered, 0 when ready. */
  hoursLeft: number;
  daysSince: number | null;
};

export function recoveryHours(sets: number) {
  return Math.max(48, Math.min(96, 36 + 4 * sets));
}

export function muscleMap(game: GameState, now = Date.now()): MapGroupState[] {
  const sessions = [...game.sessions.values()].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const weekAgo = now - 7 * 86_400_000;

  return MAP_GROUPS.map((g): MapGroupState => {
    const stat = game.groups.find((x) => x.group === g);
    let last: { at: number; sets: number } | null = null;
    let weekSets = 0;
    for (const s of sessions) {
      const gain = s.groups.find((x) => x.group === g);
      if (!gain || gain.sets <= 0) continue;
      const at = Date.parse(s.startedAt);
      last = { at, sets: gain.sets };
      if (at >= weekAgo) weekSets += gain.sets;
    }
    const p = stat?.progress;
    const level = stat?.level ?? 0;
    let status: RecoveryStatus = "never";
    let recovery = 1;
    let hoursLeft = 0;
    if (last) {
      const needed = recoveryHours(last.sets);
      const hours = Math.max(0, (now - last.at) / 3_600_000);
      recovery = Math.min(1, hours / needed);
      hoursLeft = Math.max(0, Math.ceil(needed - hours));
      status = recovery < 0.4 ? "loaded" : recovery < 1 ? "recovering" : stat?.neglected && !game.collecting ? "neglected" : "ready";
    }
    return {
      group: g,
      label: stat?.label ?? g,
      hidden: stat?.hidden ?? false,
      level,
      title: p?.title ?? groupTitleOf(level),
      nextTitle: groupTitleOf(level + 1),
      intoLevel: p?.intoLevel ?? 0,
      levelSize: p?.levelSize ?? 0,
      setsToNext: p ? Math.max(1, Math.ceil((p.levelSize - p.intoLevel) / GROUP_XP_PER_SET)) : 0,
      totalSets: stat?.sets ?? 0,
      weekSets: Math.round(weekSets),
      status,
      recovery,
      hoursLeft,
      daysSince: stat?.daysSince ?? null,
    };
  });
}
