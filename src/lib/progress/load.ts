/**
 * Training load from session RPE (Foster): load = session RPE (1–10) × duration in minutes, in arbitrary units (AU).
 * Atlas only computes and reports the numbers; it never says what to do with them.
 * Pure, usable on server and client. Days are Prague calendar days, weeks run Monday–Sunday.
 */
import { addDays, daysBetween, pragueDay, weekStart } from "./dates";

export type LoadInput = { id: string; title: string; startedAt: string; finishedAt: string; sessionRpe: number | null };

export type SessionLoad = {
  workout_id: string;
  title: string;
  date: string;
  duration_min: number;
  session_rpe: number | null;
  load: number | null;
  missing_rpe: boolean;
};

export type WeekLoad = {
  week_start: string;
  /** Sum of the loads of the week's workouts that have a session RPE. */
  load_sum: number;
  sessions: number;
  missing_count: number;
  /** Mean daily load / standard deviation of daily load over the 7 days (rest days = 0). Null for the running week. */
  monotony: number | null;
  /** load_sum × monotony. */
  strain: number | null;
  /** Average weekly load of the (up to) 6 finished weeks before this one; null without enough history. */
  chronic_6w: number | null;
  /** load_sum / chronic_6w; null without at least 4 finished weeks of history. */
  acwr: number | null;
  /** True for the week that is still running. */
  current: boolean;
};

export type AcwrReason = "insufficient_history" | "no_chronic_load";

export type CurrentLoad = {
  acute_7d: number;
  week_to_date: number;
  chronic_6w: number | null;
  /** Finished weeks the chronic average is taken over (max 6). */
  chronic_weeks: number;
  acwr: number | null;
  acwr_reason?: AcwrReason;
  /** Workouts in the last 7 days without a session RPE (not counted in acute_7d). */
  missing_7d: number;
};

export type TrainingLoad = { sessions: SessionLoad[]; weeks: WeekLoad[]; current: CurrentLoad };

/** Finished weeks of data needed before ACWR is given. */
export const MIN_HISTORY_WEEKS = 4;
const CHRONIC_WEEKS = 6;

export const durationMin = (start: string, end: string) =>
  Math.max(0, Math.round((Date.parse(end) - Date.parse(start)) / 60000));

const round = (v: number, digits = 2) => Math.round(v * 10 ** digits) / 10 ** digits;

export function sessionLoad(s: LoadInput): SessionLoad {
  const duration = durationMin(s.startedAt, s.finishedAt);
  const load = s.sessionRpe !== null ? Math.round(s.sessionRpe * duration) : null;
  return {
    workout_id: s.id,
    title: s.title,
    date: pragueDay(s.startedAt),
    duration_min: duration,
    session_rpe: s.sessionRpe,
    load,
    missing_rpe: load === null,
  };
}

/** Load per day (only workouts with a session RPE). */
function dailyLoads(sessions: SessionLoad[]) {
  const map = new Map<string, number>();
  for (const s of sessions) if (s.load !== null) map.set(s.date, (map.get(s.date) ?? 0) + s.load);
  return map;
}

function weekSum(daily: Map<string, number>, start: string, days = 7) {
  let sum = 0;
  for (let i = 0; i < days; i++) sum += daily.get(addDays(start, i)) ?? 0;
  return sum;
}

function monotonyOf(daily: Map<string, number>, start: string) {
  const values = Array.from({ length: 7 }, (_, i) => daily.get(addDays(start, i)) ?? 0);
  const mean = values.reduce((a, b) => a + b, 0) / 7;
  if (mean === 0) return null;
  const sd = Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / 7);
  return sd === 0 ? null : mean / sd;
}

/**
 * Chronic load for the week starting `start`: average weekly sum of the finished weeks before it, at most 6,
 * counted only from the first week with load data. ACWR needs at least 4 such weeks.
 */
function chronicFor(daily: Map<string, number>, start: string, firstWeek: string | null) {
  if (!firstWeek) return { chronic: null, weeks: 0 };
  const available = Math.min(CHRONIC_WEEKS, Math.max(0, daysBetween(firstWeek, start) / 7));
  if (available < MIN_HISTORY_WEEKS) return { chronic: null, weeks: available };
  let sum = 0;
  for (let w = 1; w <= available; w++) sum += weekSum(daily, addDays(start, -7 * w));
  return { chronic: sum / available, weeks: available };
}

/**
 * Load per workout and per week between `from` and `to` (inclusive), plus the current numbers relative to `today`.
 * `all` must contain every finished workout (the chronic load looks 6 weeks before `from`).
 */
export function trainingLoad(all: LoadInput[], from: string, to: string, today: string): TrainingLoad {
  const loads = all.map(sessionLoad).sort((a, b) => a.date.localeCompare(b.date));
  const daily = dailyLoads(loads);
  const firstLoad = loads.find((s) => s.load !== null);
  const firstWeek = firstLoad ? weekStart(firstLoad.date) : null;
  const thisWeek = weekStart(today);

  const weeks: WeekLoad[] = [];
  for (let start = weekStart(from); start <= to; start = addDays(start, 7)) {
    const inWeek = loads.filter((s) => s.date >= start && s.date <= addDays(start, 6));
    const current = start === thisWeek;
    const sum = weekSum(daily, start);
    const monotony = current || start > thisWeek ? null : monotonyOf(daily, start);
    const { chronic } = chronicFor(daily, start, firstWeek);
    weeks.push({
      week_start: start,
      load_sum: sum,
      sessions: inWeek.length,
      missing_count: inWeek.filter((s) => s.missing_rpe).length,
      monotony: monotony === null ? null : round(monotony),
      strain: monotony === null ? null : Math.round(sum * monotony),
      chronic_6w: chronic === null ? null : Math.round(chronic),
      acwr: chronic ? round(sum / chronic) : null,
      current,
    });
  }

  const acuteFrom = addDays(today, -6);
  const last7 = loads.filter((s) => s.date >= acuteFrom && s.date <= today);
  const acute = last7.reduce((a, s) => a + (s.load ?? 0), 0);
  const { chronic, weeks: chronicWeeks } = chronicFor(daily, thisWeek, firstWeek);
  const acwr = chronic ? round(acute / chronic) : null;

  return {
    sessions: loads.filter((s) => s.date >= from && s.date <= to).reverse(),
    weeks,
    current: {
      acute_7d: acute,
      week_to_date: weekSum(daily, thisWeek, daysBetween(thisWeek, today) + 1),
      chronic_6w: chronic === null ? null : Math.round(chronic),
      chronic_weeks: chronicWeeks,
      acwr,
      ...(acwr === null ? { acwr_reason: chronic === null ? "insufficient_history" : "no_chronic_load" } : {}),
      missing_7d: last7.filter((s) => s.missing_rpe).length,
    } as CurrentLoad,
  };
}

/** Default range: the last 12 weeks (this week included). */
export function defaultLoadRange(today: string, weeks = 12) {
  return { from: addDays(weekStart(today), -7 * (weeks - 1)), to: today };
}
