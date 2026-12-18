import "server-only";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCatalog } from "@/lib/data/exercises";
import { describeDbError, getQueue } from "@/lib/data/planned-workouts";
import { getBodyMeasurements, getBodyWeights, getProgressSets, getRecordBook } from "@/lib/data/progress";
import { queuePlan, updateQueuedWorkout } from "@/lib/data/queue-plan";
import {
  describeSessionError,
  getActiveSession,
  getCoachReview,
  getDaysSinceLast,
  getFinishedSessions,
  getSession,
} from "@/lib/data/workout-sessions";
import { MUSCLE_GROUPS, matchByName, normalizeName, type MuscleGroup } from "@/lib/exercises/catalog";
import { describeCatalogError } from "@/lib/data/exercises";
import { newExerciseSchema } from "@/lib/schemas/plan";
import { compositionSeries, seriesChange, smoothWeights, trendChange, weightsByDay } from "@/lib/progress/body";
import { addDays, daysBetween, pragueDay, todayKey } from "@/lib/progress/dates";
import { exerciseMode, exerciseOverviews, personalRecords, sessionPoints, type ProgressSet } from "@/lib/progress/stats";
import { weeklySets } from "@/lib/progress/weekly";
import { defaultLoadRange, trainingLoad, type CurrentLoad } from "@/lib/progress/load";
import { buildProtocol } from "@/lib/workout/protocol";
import { sessionRecords } from "@/lib/workout/records";
import { describeGameError, getBadges, getGame } from "@/lib/data/game";
import { BADGES_SCHEMA_ID, parseBadgeCatalog } from "@/lib/game/badges";
import { protocolGame, type GameState } from "@/lib/game/engine";
import { getGoals, sortGoals, upsertGoals, type GoalWithProgress } from "@/lib/data/goals";
import { getReadinessReadings } from "@/lib/data/readiness";
import { READINESS_SOURCES, baselineOf, checkinReadiness, snapshot, type ReadinessReading } from "@/lib/readiness";
import { GOALS_SCHEMA_ID, goalInputSchema, goalIssues, type GoalInput } from "@/lib/goals/schema";

/**
 * Tools for the AI coach (a Claude project connected as a custom connector).
 * Read tools return JSON in the same shapes the coach knows from docs/trainer/atlas-format.md.
 * Writes: the queue (add, replace, edit one, take one off), new catalog exercises, the coach's review of a
 * workout and per-exercise notes. Nothing is ever deleted.
 */

type Result<T> = { ok: true; value: T } | { ok: false; error: string };
type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean };

const json = (value: unknown): ToolResult => ({ content: [{ type: "text", text: JSON.stringify(value, null, 2) }] });
const fail = (message: string): ToolResult => ({ content: [{ type: "text", text: message }], isError: true });
const unwrap = <T,>(r: Result<T>) => {
  if (!r.ok) throw new ToolError(r.error);
  return r.value;
};
const queueItems = (r: Awaited<ReturnType<typeof getQueue>>) => {
  if (!r.ok) throw new ToolError(r.error);
  return r.items;
};
class ToolError extends Error {}

/** Unknown column: migration 20261221000000_coach_notes.sql has not been run yet. */
const noteError = (error: { code?: string; message: string }, fallback: (e: typeof error) => string) =>
  error.code === "42703" || error.code === "PGRST204"
    ? "Atlas needs a database update first: the athlete must run migration 20261221000000_coach_notes.sql."
    : fallback(error);

/** Runs a tool body, turning data-layer errors into a readable tool error. */
async function run(fn: () => Promise<ToolResult>): Promise<ToolResult> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ToolError) return fail(e.message);
    console.error("MCP tool failed", e);
    return fail("Atlas: unexpected server error.");
  }
}

const round = (v: number, digits = 1) => Math.round(v * 10 ** digits) / 10 ** digits;
const durationMin = (start: string, end: string) => Math.max(0, Math.round((Date.parse(end) - Date.parse(start)) / 60000));

/** Optional date range (Europe/Prague calendar days, both inclusive). */
const day = z.iso.date();
const rangeShape = {
  from: day.optional().describe("First day, YYYY-MM-DD (Europe/Prague), inclusive."),
  to: day.optional().describe("Last day, YYYY-MM-DD (Europe/Prague), inclusive."),
};
type Range = { from?: string; to?: string };
const inRange = (d: string, r: Range) => (!r.from || d >= r.from) && (!r.to || d <= r.to);
/** UTC bounds a bit wider than the Prague days; results are filtered by pragueDay afterwards. */
const dbRange = (r: Range) => ({
  from: r.from ? `${addDays(r.from, -1)}T00:00:00Z` : undefined,
  to: r.to ? `${addDays(r.to, 2)}T00:00:00Z` : undefined,
});

async function finishedIn(r: Range, limit: number) {
  const list = unwrap(await getFinishedSessions(r.from || r.to ? 1000 : limit, dbRange(r)));
  return list.filter((w) => inRange(pragueDay(w.startedAt), r)).slice(0, limit);
}

/** Last day each muscle group got work sets, newest first. */
function lastByGroup(sets: ProgressSet[], groupOf: (code: string) => MuscleGroup | undefined, today: string) {
  const last = new Map<MuscleGroup, string>();
  for (const s of sets) {
    if (s.kind === "warmup" || !s.code) continue;
    const group = groupOf(s.code);
    if (!group || group === "cardio") continue;
    const d = pragueDay(s.startedAt);
    if (!last.has(group) || last.get(group)! < d) last.set(group, d);
  }
  return [...last]
    .sort((a, b) => b[1].localeCompare(a[1]))
    .map(([group, d]) => ({ group, label: MUSCLE_GROUPS[group], last_date: d, days_ago: daysBetween(d, today) }));
}

/** Readiness for the coach: latest reading, usual value per source and the last readings. */
function readinessSummary(readings: ReadinessReading[]) {
  const latest = readings.at(-1);
  return {
    note:
      "Readiness 0-100 per workout. Source today: checkin (pre-workout sleep 35 %, energy 40 %, soreness 25 % inverted); " +
      "later also watch (Samsung Energy score). Sources are never mixed: compare a score only with the baseline of the " +
      "same source (average of its last 10 readings). Subjective feeling, weigh it accordingly.",
    latest: latest
      ? { date: pragueDay(latest.at), ...snapshot(latest.score, latest.source, readings, latest.at) }
      : null,
    baseline_by_source: Object.fromEntries(
      READINESS_SOURCES.map((source) => [source, baselineOf(readings, source)?.avg ?? null]),
    ),
    recent: readings.slice(-10).map((r) => ({ date: pragueDay(r.at), score: r.score, source: r.source })),
  };
}

/** The game state for protocols; null when the game tables are missing (protocols still work). */
async function gameOrNull(): Promise<GameState | null> {
  const game = await getGame();
  return game.ok ? game.value : null;
}

async function protocolOf(id: string, game?: Promise<GameState | null>) {
  const session = unwrap(await getSession(id));
  if (!session || session.status !== "done") return null;
  const [days, book, catalog, review, state, readings] = await Promise.all([
    getDaysSinceLast(session),
    getRecordBook(session.startedAt),
    getCatalog(),
    getCoachReview(session.id),
    game ?? gameOrNull(),
    getReadinessReadings(),
  ]);
  const records =
    book.ok && catalog.ok ? sessionRecords(session.exercises, session.sets, book.value, catalog.value) : undefined;
  return {
    workout_id: session.id,
    ...buildProtocol(
      session,
      days.ok ? days.value : null,
      records,
      protocolGame(state, session.id),
      snapshot(checkinReadiness(session.checkin), "checkin", readings.ok ? readings.value : [], session.startedAt),
    ),
    coach_review: review?.text ?? null,
  };
}

async function bodyWeight(r: Range = {}) {
  const all = smoothWeights(weightsByDay(unwrap(await getBodyWeights())));
  const points = all.filter((p) => inRange(p.day, r));
  const last = points.at(-1);
  return {
    points,
    summary: last
      ? {
          last_day: last.day,
          last_kg: last.kg,
          trend_kg: round(last.trend),
          change_7d_kg: (() => { const c = trendChange(points, 7); return c === null ? null : round(c); })(),
          change_30d_kg: (() => { const c = trendChange(points, 30); return c === null ? null : round(c); })(),
        }
      : null,
  };
}

/** Morning measurements with waist and body composition from the watch, plus changes over 4 and 12 weeks. */
async function bodyComposition(r: Range = {}) {
  const list = unwrap(await getBodyMeasurements()).filter((m) => inRange(m.day, r));
  const measured = list.filter(
    (m) => m.waistCm !== null || m.muscleKg !== null || m.fatPct !== null || m.fatKg !== null || m.waterKg !== null,
  );
  const lastWaist = [...measured].reverse().find((m) => m.waistCm !== null);
  const change = (key: "muscleKg" | "fatPct" | "fatKg" | "waistCm", days: number) => {
    const c = seriesChange(compositionSeries(list, key), days);
    return c === null ? null : round(c);
  };
  const last = measured.at(-1);
  return {
    measurements: measured,
    summary: last
      ? {
          last_day: last.day,
          weight_kg: last.kg,
          skeletal_muscle_kg: last.muscleKg,
          body_fat_pct: last.fatPct,
          body_fat_kg: last.fatKg,
          body_water_kg: last.waterKg,
          bmi: last.bmi,
          bmr_kcal: last.bmrKcal,
          waist_cm: lastWaist?.waistCm ?? null,
          waist_last_day: lastWaist?.day ?? null,
          measurements_total: measured.length,
          change_4w: {
            skeletal_muscle_kg: change("muscleKg", 28),
            body_fat_pct: change("fatPct", 28),
            body_fat_kg: change("fatKg", 28),
            waist_cm: change("waistCm", 28),
          },
          change_12w: {
            skeletal_muscle_kg: change("muscleKg", 84),
            body_fat_pct: change("fatPct", 84),
            body_fat_kg: change("fatKg", 84),
            waist_cm: change("waistCm", 84),
          },
        }
      : null,
  };
}

/** One goal for the coach: definition, status and how far the athlete is. */
function goalJson(g: GoalWithProgress) {
  const p = g.progress;
  return {
    code: g.code,
    title: g.title,
    type: g.type,
    exercise_id: g.exercise_id,
    exercise_name: g.exerciseName,
    target: g.target,
    due: g.due,
    status: g.status,
    achieved_at: g.achieved_at,
    note: g.note,
    created_by: g.created_by,
    created_on: g.created_day,
    current: p.value === null ? null : round(p.value),
    current_label: p.valueLabel || null,
    target_label: p.targetLabel || null,
    progress: p.fraction === null ? null : round(p.fraction, 2),
    days_to_due: p.daysLeft,
    ...(p.over !== undefined ? { over_limit: p.over } : {}),
  };
}

const GOALS_NOTE =
  "Goals are agreed with the athlete. Strength goals: current = best of the last 12 weeks, met by a workout from the day " +
  "the goal was created (sets_reps_weight: in one workout; rpe_max counts only sets with a logged RPE). body_weight and " +
  "waist_cm use the smoothed trend. progress is 0-1 (null = manual). Atlas marks met goals achieved by itself. " +
  "Goals give no XP and never change the plan by themselves.";

const COMPOSITION_NOTE =
  "Body composition comes from a Samsung Galaxy Watch (bioimpedance), entered by hand, usually once a week in the morning. " +
  "Single values are rough and swing with hydration; judge the trend over several weeks, not one reading. " +
  "Waist circumference (cm) is measured by hand with a tape (morning, fasted, at the navel, after breathing out): " +
  "weight going up with a steady waist suggests muscle, a growing waist suggests fat.";

const LOAD_NOTE =
  "Session RPE method: load = session_rpe (whole workout, 1-10, entered at the end or later) x duration_min, in AU. " +
  "Workouts without session_rpe are not estimated: load null, missing_rpe true, counted in missing_count. Weeks run " +
  "Monday-Sunday (Europe/Prague). acute_7d = rolling last 7 days incl. today, week_to_date = this calendar week. " +
  "chronic_6w = average weekly load_sum of the finished weeks before this one (max 6, counted from the first week with " +
  "load data); acwr = acute_7d / chronic_6w, null with acwr_reason insufficient_history until 4 finished weeks exist. " +
  "Per week: chronic_6w and acwr use that week's load_sum; monotony = mean / SD of daily load over 7 days (rest days 0), " +
  "strain = load_sum x monotony, both null for the running week. With 2-3 workouts a week monotony says little. " +
  "Atlas only reports numbers; it never recommends.";

const loadSummary = (c: CurrentLoad) => ({
  acute_7d: c.acute_7d,
  week_to_date: c.week_to_date,
  chronic_6w: c.chronic_6w,
  acwr: c.acwr,
  ...(c.acwr_reason ? { acwr_reason: c.acwr_reason } : {}),
  missing_rpe_7d: c.missing_7d,
});

export function registerCoachTools(server: McpServer) {
  server.registerTool(
    "atlas_overview",
    {
      title: "Přehled",
      description:
        "Start here. Today's date (Europe/Prague), the last finished workouts, days since the last one, " +
        "workouts per week, a running workout if any, the queue of planned workouts (titles, in order), " +
        "when each muscle group was last trained, body weight trend, latest body composition (muscle, fat, waist), " +
        "training load in short (acute 7 days, this week, chronic, ACWR), active goals with progress, work sets per muscle group for the last 4 weeks, " +
        "readiness (0-100, with its source, compared only with the athlete's own average from the same source) " +
        "and the game levels of the muscle groups (informative only, never a reason to change the plan).",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    () =>
      run(async () => {
        const today = todayKey();
        const setsPromise = getProgressSets();
        const goalsPromise = setsPromise.then((s) => getGoals(s.ok ? { sets: s.value } : {}));
        const [finished, queue, active, sets, catalog, weight, composition, game, goals, readings, allFinished] = await Promise.all([
          getFinishedSessions(500),
          getQueue(),
          getActiveSession(),
          setsPromise,
          getCatalog(),
          bodyWeight(),
          bodyComposition(),
          gameOrNull(),
          goalsPromise,
          getReadinessReadings(),
          getFinishedSessions(2000),
        ]);
        const workouts = unwrap(finished);
        const loadRange = defaultLoadRange(today);
        const load = allFinished.ok ? trainingLoad(allFinished.value, loadRange.from, loadRange.to, today).current : null;
        const groupByCode = new Map(unwrap(catalog).map((e) => [e.code, e.muscleGroup]));
        const groupOf = (code: string) => groupByCode.get(code);
        const weekly = weeklySets(unwrap(sets), groupOf, 4, today);
        const lastDay = workouts[0] ? pragueDay(workouts[0].startedAt) : null;
        const days = workouts.map((w) => pragueDay(w.startedAt));
        const running = unwrap(active);

        return json({
          today,
          workouts_total: workouts.length,
          days_since_last_workout: lastDay ? daysBetween(lastDay, today) : null,
          workouts_last_7_days: days.filter((d) => daysBetween(d, today) < 7).length,
          workouts_last_28_days: days.filter((d) => daysBetween(d, today) < 28).length,
          recent_workouts: workouts.slice(0, 5).map((w) => ({
            workout_id: w.id,
            title: w.title,
            date: pragueDay(w.startedAt),
            duration_min: durationMin(w.startedAt, w.finishedAt),
          })),
          running_workout: running ? { workout_id: running.id, title: running.title, started_at: running.startedAt } : null,
          queue: queueItems(queue).map((q, i) => ({ queue_id: q.id, order: i + 1, title: q.title, imported_at: q.importedAt })),
          last_trained_by_muscle_group: lastByGroup(unwrap(sets), groupOf, today),
          body_weight: weight.summary,
          body_composition: composition.summary,
          training_load: load
            ? { note: "Session RPE x minutes (AU). Details and weeks: get_training_load.", ...loadSummary(load) }
            : null,
          active_goals: goals.ok
            ? sortGoals(goals.value.filter((g) => g.status === "active")).map((g) => ({
                code: g.code,
                title: g.title,
                current_label: g.progress.valueLabel || null,
                target_label: g.progress.targetLabel || null,
                progress: g.progress.fraction === null ? null : round(g.progress.fraction, 2),
                due: g.due,
                days_to_due: g.progress.daysLeft,
              }))
            : null,
          weekly_work_sets: {
            note: "Work sets (no warm-ups, no skipped sets) per muscle group, by week starting Monday; last = this week.",
            weeks: weekly.weeks,
            groups: weekly.groups.map((g) => ({ group: g.group, label: g.label, sets: g.counts })),
          },
          readiness: readinessSummary(unwrap(readings)),
          muscle_group_levels: game?.settings.enabled
            ? {
                note:
                  "Game only, for information: level grows with all-time work sets (10 = 1, 40 = 2, 90 = 3, 250 = 5), " +
                  "never decreases; xp = work sets x 10. Do not adapt training to it.",
                groups: game.groups
                  .filter((g) => !g.hidden)
                  .map((g) => ({
                    group: g.group,
                    label: g.label,
                    level: g.level,
                    title: g.progress.title,
                    xp: g.progress.xp,
                    xp_to_next_level: g.progress.levelSize - g.progress.intoLevel,
                  })),
              }
            : null,
        });
      }),
  );

  server.registerTool(
    "list_workouts",
    {
      title: "Odcvičené tréninky",
      description:
        "Finished workouts, newest first: workout_id, title, date, start, end and duration. " +
        "Optional date range. Use get_workout_protocol for detail.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(200).default(20).describe("How many workouts at most, default 20."),
        ...rangeShape,
      }),
      annotations: { readOnlyHint: true },
    },
    ({ limit, from, to }) =>
      run(async () => {
        const workouts = await finishedIn({ from, to }, limit);
        return json(
          workouts.map((w) => ({
            workout_id: w.id,
            title: w.title,
            date: pragueDay(w.startedAt),
            started_at: w.startedAt,
            finished_at: w.finishedAt,
            duration_min: durationMin(w.startedAt, w.finishedAt),
          })),
        );
      }),
  );

  server.registerTool(
    "get_workout_protocol",
    {
      title: "Protokol tréninku",
      description:
        "Full protocol (atlas.protocol/v1, see atlas-format.md) of finished workouts: check-in, every set " +
        "with planned vs. actual reps, kg, RPE, rest, issues, skips, pain, records, notes, plus your coach_review. " +
        "Give workout_id for one workout, or from/to for all workouts in a range (at most 20, newest first). " +
        "With neither, returns the latest workout.",
      inputSchema: z.object({
        workout_id: z.uuid().optional().describe("workout_id from list_workouts or atlas_overview."),
        ...rangeShape,
      }),
      annotations: { readOnlyHint: true },
    },
    ({ workout_id, from, to }) =>
      run(async () => {
        if (workout_id) {
          const protocol = await protocolOf(workout_id);
          return protocol ? json(protocol) : fail("Finished workout not found.");
        }
        const ids = (await finishedIn({ from, to }, from || to ? 20 : 1)).map((w) => w.id);
        if (!ids.length) return fail("No finished workout in this range.");
        const protocols = [];
        const game = gameOrNull();
        for (const id of ids) protocols.push(await protocolOf(id, game));
        return json(from || to ? protocols.filter(Boolean) : protocols[0]);
      }),
  );

  server.registerTool(
    "get_exercise_progress",
    {
      title: "Progres cviku",
      description:
        "History of one exercise across finished workouts, oldest first: per workout the best set, max kg, " +
        "estimated 1RM (Epley, 1-12 reps), volume (kg x reps), reps or hold time, the logged work sets, " +
        "and personal records. Find the exercise by catalog code (exercise_id) or by name. Optional date range.",
      inputSchema: z.object({
        exercise_id: z.string().max(60).optional().describe("Catalog code, e.g. bench-press."),
        name: z.string().max(120).optional().describe("Exercise name, used when the code is not known."),
        last: z.number().int().min(1).max(200).default(20).describe("Only the last N workouts, default 20."),
        ...rangeShape,
      }),
      annotations: { readOnlyHint: true },
    },
    ({ exercise_id, name, last, from, to }) =>
      run(async () => {
        if (!exercise_id && !name) return fail("Give exercise_id or name.");
        const catalog = unwrap(await getCatalog());
        const found = exercise_id
          ? catalog.find((e) => e.code === exercise_id.trim())
          : matchByName(catalog, name!);
        const key = found ? found.code : `nazev:${name!.trim()}`;
        const sets = unwrap(await getProgressSets()).filter((s) => s.key === key && inRange(pragueDay(s.startedAt), { from, to }));
        if (!sets.length) return fail(`No logged sets for ${found ? found.code : name}.`);

        const mode = exerciseMode(sets);
        const points = sessionPoints(sets, mode);
        const records = personalRecords(sets, mode, points);
        const bySession = new Map<string, typeof sets>();
        for (const s of sets) bySession.set(s.sessionId, [...(bySession.get(s.sessionId) ?? []), s]);

        return json({
          exercise_id: found?.code ?? null,
          name: found?.name ?? sets[0].exercise,
          muscle_group: found?.muscleGroup ?? null,
          mode,
          workouts_total: points.length,
          records,
          workouts: points.slice(-last).map((p) => ({
            workout_id: p.sessionId,
            date: p.day,
            top_set: p.top,
            values: Object.fromEntries(Object.entries(p.values).map(([k, v]) => [k, round(v!)])),
            new_records: p.records,
            sets: (bySession.get(p.sessionId) ?? []).map((s) => ({
              kind: s.kind,
              reps: s.reps,
              weight_kg: s.weightKg,
              duration_s: s.durationS,
            })),
          })),
        });
      }),
  );

  server.registerTool(
    "get_catalog",
    {
      title: "Číselník cviků",
      description:
        "The exercise catalog (číselník): exercise_id (code), name, type, muscle_group, equipment, aliases, archived, " +
        "plus how often and when each was last done with its best value. Plans must use these codes; " +
        "a brand-new exercise goes into the plan's new_exercises.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    () =>
      run(async () => {
        const [catalog, sets] = await Promise.all([getCatalog(), getProgressSets()]);
        const stats = new Map(exerciseOverviews(unwrap(sets)).map((o) => [o.key, o]));
        return json(
          unwrap(catalog).map((e) => {
            const o = stats.get(e.code);
            return {
              exercise_id: e.code,
              name: e.name,
              type: e.type,
              muscle_group: e.muscleGroup,
              equipment: e.equipment,
              aliases: e.aliases.length ? e.aliases : undefined,
              archived: e.archived || undefined,
              coach_note: e.coachNote || undefined,
              workouts_done: o?.sessions ?? 0,
              last_done: o?.lastDay ?? null,
              best: o?.headline ? { metric: o.headline.metric, value: round(o.headline.value) } : null,
            };
          }),
        );
      }),
  );

  server.registerTool(
    "get_body_weight",
    {
      title: "Tělesná váha",
      description:
        "Body weight from workout check-ins and morning weigh-ins the athlete entered in the app (one shared trend), one reading per day (the latest that day), oldest first, with a smoothed trend " +
        "(about 7-day moving average) and the trend change over 7 and 30 days. Optional date range. " +
        "Muscle and fat are in get_body_composition.",
      inputSchema: z.object(rangeShape),
      annotations: { readOnlyHint: true },
    },
    ({ from, to }) =>
      run(async () => {
        const { points, summary } = await bodyWeight({ from, to });
        return json({ summary, readings: points.map((p) => ({ date: p.day, kg: p.kg, trend_kg: round(p.trend) })) });
      }),
  );

  server.registerTool(
    "get_body_composition",
    {
      title: "Složení těla",
      description:
        "Body composition measurements the athlete entered in the app, oldest first: date, weight, waist circumference cm, " +
        "skeletal muscle kg, body fat % and kg, body water kg, BMI and BMR (kcal); a missing value is null. Plus the latest values " +
        "(waist_cm = latest waist with its date) and the change of muscle, fat and waist over 4 and 12 weeks. Use it to judge whether the athlete gains muscle rather than fat " +
        "(together with get_body_weight for the daily weight trend). Optional date range. " +
        COMPOSITION_NOTE,
      inputSchema: z.object(rangeShape),
      annotations: { readOnlyHint: true },
    },
    ({ from, to }) =>
      run(async () => {
        const { measurements, summary } = await bodyComposition({ from, to });
        return json({
          note: COMPOSITION_NOTE,
          summary,
          measurements: measurements.map((m) => ({
            date: m.day,
            weight_kg: m.kg,
            waist_cm: m.waistCm,
            skeletal_muscle_kg: m.muscleKg,
            body_fat_pct: m.fatPct,
            body_fat_kg: m.fatKg,
            body_water_kg: m.waterKg,
            bmi: m.bmi,
            bmr_kcal: m.bmrKcal,
          })),
        });
      }),
  );

  server.registerTool(
    "get_queue",
    {
      title: "Fronta tréninků",
      description: "Planned workouts waiting in the queue, in order (first = next), each with its full plan JSON.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    () =>
      run(async () => {
        const queue = queueItems(await getQueue());
        return json(
          queue.map((q, i) => ({
            queue_id: q.id,
            order: i + 1,
            title: q.title,
            trainer_note: q.trainerNote,
            imported_at: q.importedAt,
            workout: q.workout,
          })),
        );
      }),
  );

  server.registerTool(
    "queue_workouts",
    {
      title: "Přidat tréninky do fronty",
      description:
        "Adds the workouts of a plan (atlas.plan/v1 exactly as in atlas-format.md) to the end of the queue. " +
        "Every exercise must use a catalog exercise_id; new exercises go in new_exercises and are added to the catalog. " +
        "mode 'replace' first takes all queued workouts off the queue (kept in history as skipped, not deleted). " +
        "Validation errors come back as text: fix the plan and call again. Confirm with the athlete before 'replace'.",
      inputSchema: z.object({
        plan: z
          .union([z.string(), z.record(z.string(), z.unknown())])
          .describe("The plan object (atlas.plan/v1), or the same as a JSON string."),
        mode: z.enum(["append", "replace"]).default("append"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    },
    ({ plan, mode }) =>
      run(async () => {
        const result = await queuePlan(typeof plan === "string" ? plan : JSON.stringify(plan), mode);
        if (!result.ok) return fail(`Plan rejected:\n- ${result.errors.join("\n- ")}`);
        return json({
          queued: result.queued.map((q) => ({ queue_id: q.id, title: q.title })),
          new_exercises_added: result.newExercises,
          taken_off_queue: result.replaced,
        });
      }),
  );

  server.registerTool(
    "remove_from_queue",
    {
      title: "Odebrat z fronty",
      description: "Takes one planned workout off the queue (kept in history as skipped, not deleted).",
      inputSchema: z.object({ queue_id: z.uuid().describe("queue_id from get_queue or atlas_overview.") }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    ({ queue_id }) =>
      run(async () => {
        const { supabase, user } = await db();
        const { data, error } = await supabase
          .from("planned_workouts")
          .update({ status: "skipped" })
          .eq("id", queue_id)
          .eq("user_id", user.id)
          .eq("status", "queued")
          .select("id, title");
        if (error) return fail(describeDbError(error));
        if (!data?.length) return fail("No queued workout with this queue_id.");
        return json({ removed: { queue_id: data[0].id, title: data[0].title } });
      }),
  );

  server.registerTool(
    "get_weekly_volume",
    {
      title: "Týdenní objem",
      description:
        "Work sets (no warm-ups, no skipped sets) per muscle group per week (weeks start on Monday), " +
        "plus finished workouts per week. Up to 26 weeks back from `to` (default today).",
      inputSchema: z.object({
        weeks: z.number().int().min(1).max(26).default(8),
        to: day.optional().describe("Week containing this day is the last one, YYYY-MM-DD. Default today."),
      }),
      annotations: { readOnlyHint: true },
    },
    ({ weeks, to }) =>
      run(async () => {
        const end = to ?? todayKey();
        const [sets, catalog] = await Promise.all([getProgressSets(), getCatalog()]);
        const groupByCode = new Map(unwrap(catalog).map((e) => [e.code, e.muscleGroup]));
        const weekly = weeklySets(unwrap(sets), (code) => groupByCode.get(code), weeks, end);
        const workouts = await finishedIn({ from: weekly.weeks[0], to: addDays(weekly.weeks.at(-1)!, 6) }, 1000);
        const perWeek = weekly.weeks.map(
          (start) => workouts.filter((w) => inRange(pragueDay(w.startedAt), { from: start, to: addDays(start, 6) })).length,
        );
        return json({
          weeks: weekly.weeks,
          workouts: perWeek,
          groups: weekly.groups.map((g) => ({ group: g.group, label: g.label, sets: g.counts })),
        });
      }),
  );

  server.registerTool(
    "get_training_load",
    {
      title: "Tréninková zátěž",
      description:
        "Training load by the session RPE method (session_rpe x duration_min, AU): every workout in the range, " +
        "weekly sums (Monday-Sunday) with missing-RPE count, monotony, strain, chronic average and ACWR, and the " +
        "current numbers (acute 7 days, this week, chronic 6 weeks, ACWR). Default range: the last 12 weeks.",
      inputSchema: z.object(rangeShape),
      annotations: { readOnlyHint: true },
    },
    ({ from, to }) =>
      run(async () => {
        const today = todayKey();
        const def = defaultLoadRange(today);
        const range = { from: from ?? (to ? addDays(to, -83) : def.from), to: to ?? def.to };
        if (range.from > range.to) throw new ToolError("`from` must not be after `to`.");
        if (daysBetween(range.from, range.to) > 366 * 2) throw new ToolError("Range can be at most 2 years.");
        const all = unwrap(await getFinishedSessions(5000));
        const load = trainingLoad(all, range.from, range.to, today);
        return json({
          note: LOAD_NOTE,
          range,
          sessions: load.sessions,
          weeks: load.weeks.map(({ current, ...w }) => ({ ...w, ...(current ? { running: true } : {}) })),
          current: {
            acute_7d: load.current.acute_7d,
            week_to_date: load.current.week_to_date,
            chronic_6w: load.current.chronic_6w,
            chronic_weeks: load.current.chronic_weeks,
            acwr: load.current.acwr,
            ...(load.current.acwr_reason ? { acwr_reason: load.current.acwr_reason } : {}),
            missing_rpe_7d: load.current.missing_7d,
          },
        });
      }),
  );

  server.registerTool(
    "update_queued_workout",
    {
      title: "Upravit trénink ve frontě",
      description:
        "Replaces the plan of ONE queued workout (one item of atlas.plan/v1 `workouts`, same rules as a plan), " +
        "e.g. to adapt it to pain. Other queued workouts stay as they are. Exercises must already be in the catalog " +
        "(add new ones with add_exercise first). Show the change to the athlete and get their OK before calling.",
      inputSchema: z.object({
        queue_id: z.uuid().describe("queue_id from get_queue."),
        workout: z
          .union([z.string(), z.record(z.string(), z.unknown())])
          .describe("The whole new workout object (title, exercises, ...), or the same as a JSON string."),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    ({ queue_id, workout }) =>
      run(async () => {
        const result = await updateQueuedWorkout(queue_id, typeof workout === "string" ? workout : JSON.stringify(workout));
        if (!result.ok) return fail(`Workout rejected:\n- ${result.errors.join("\n- ")}`);
        return json({ updated: { queue_id, title: result.title } });
      }),
  );

  server.registerTool(
    "add_exercise",
    {
      title: "Přidat cvik do číselníku",
      description:
        "Adds a new exercise to the catalog. Never changes or removes existing ones: fails when the code or the " +
        "name is already there (then use the existing exercise_id).",
      inputSchema: newExerciseSchema,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    },
    (exercise) =>
      run(async () => {
        const { supabase, user } = await db();
        const catalog = unwrap(await getCatalog());
        const sameCode = catalog.find((e) => e.code === exercise.exercise_id);
        if (sameCode) return fail(`exercise_id ${sameCode.code} already exists (${sameCode.name}).`);
        const sameName = matchByName(catalog, exercise.name) ?? catalog.find((e) => normalizeName(e.name) === normalizeName(exercise.name));
        if (sameName) return fail(`"${exercise.name}" already exists as ${sameName.code}.`);
        const { error } = await supabase.from("exercises").insert({
          user_id: user.id,
          code: exercise.exercise_id,
          name: exercise.name,
          type: exercise.type,
          muscle_group: exercise.muscle_group,
          equipment: exercise.equipment,
        });
        if (error) return fail(describeCatalogError(error));
        return json({ added: exercise });
      }),
  );

  server.registerTool(
    "set_workout_review",
    {
      title: "Zapsat hodnocení tréninku",
      description:
        "Writes your evaluation of a finished workout; the athlete sees it in the app on the workout summary. " +
        "Plain text in Czech, short. Calling again replaces your previous review of that workout.",
      inputSchema: z.object({
        workout_id: z.uuid(),
        review: z.string().trim().min(1).max(4000),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    ({ workout_id, review }) =>
      run(async () => {
        const { supabase, user } = await db();
        const { data, error } = await supabase
          .from("workout_sessions")
          .update({ coach_review: review, coach_review_at: new Date().toISOString() })
          .eq("id", workout_id)
          .eq("user_id", user.id)
          .eq("status", "done")
          .select("id, title");
        if (error) return fail(noteError(error, describeSessionError));
        if (!data?.length) return fail("Finished workout not found.");
        return json({ saved: { workout_id, title: data[0].title } });
      }),
  );

  server.registerTool(
    "set_exercise_note",
    {
      title: "Poznámka k cviku",
      description:
        "Sets a standing technique cue for a catalog exercise (e.g. \"upažování lehce a čistě\"), shown every time " +
        "the athlete does it in workout mode. Short, Czech. An empty note removes it.",
      inputSchema: z.object({
        exercise_id: z.string().max(60).describe("Catalog code."),
        note: z.string().trim().max(500),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    ({ exercise_id, note }) =>
      run(async () => {
        const { supabase, user } = await db();
        const { data, error } = await supabase
          .from("exercises")
          .update({ coach_note: note || null })
          .eq("code", exercise_id.trim())
          .eq("user_id", user.id)
          .select("code, name");
        if (error) return fail(noteError(error, describeCatalogError));
        if (!data?.length) return fail(`No exercise with exercise_id ${exercise_id}.`);
        return json({ saved: { exercise_id: data[0].code, name: data[0].name, note: note || null } });
      }),
  );
  server.registerTool(
    "get_goals",
    {
      title: "Cíle",
      description:
        "The athlete's goals (atlas.goals/v1, see atlas-format.md) with status and how far the athlete is: current value, " +
        "progress 0-1, days to the deadline, achieved_at. Default: all goals (active first); filter by status if needed.",
      inputSchema: z.object({
        status: z.enum(["active", "achieved", "dropped", "all"]).default("all"),
      }),
      annotations: { readOnlyHint: true },
    },
    ({ status }) =>
      run(async () => {
        const goals = unwrap(await getGoals());
        return json({
          schema: GOALS_SCHEMA_ID,
          today: todayKey(),
          note: GOALS_NOTE,
          goals: sortGoals(goals)
            .filter((g) => status === "all" || g.status === status)
            .map(goalJson),
        });
      }),
  );

  server.registerTool(
    "upsert_goals",
    {
      title: "Uložit cíle",
      description:
        "Adds new goals or updates existing ones by code (atlas.goals/v1, types and targets in atlas-format.md). " +
        "Send each goal whole. Nothing is deleted: retire a goal with status 'dropped'. A missing status keeps the stored one " +
        "(new goals start active). Only after the athlete agreed to the goals in the chat. " +
        "Returns which goals were added, updated and which are achieved already.",
      inputSchema: z.object({
        goals: z.array(z.record(z.string(), z.unknown())).min(1).max(50).describe("Goals to add or change."),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    ({ goals }) =>
      run(async () => {
        const parsed: GoalInput[] = [];
        const errors: string[] = [];
        goals.forEach((g, i) => {
          const r = goalInputSchema.safeParse(g);
          if (r.success) parsed.push(r.data);
          else errors.push(...goalIssues(r.error, `goals.${i}`));
        });
        if (errors.length) return fail(`Invalid goals:\n- ${errors.join("\n- ")}`);
        const result = await upsertGoals(parsed, "coach");
        if (!result.ok) return fail(`Goals rejected:\n- ${result.errors.join("\n- ")}`);
        const after = unwrap(await getGoals());
        const touched = new Set(parsed.map((g) => g.code));
        return json({
          added: result.value.added,
          updated: result.value.updated,
          goals: after.filter((g) => touched.has(g.code)).map(goalJson),
        });
      }),
  );

  server.registerTool(
    "get_badges",
    {
      title: "Odznaky",
      description:
        "The badge catalog (atlas.badges/v1, see atlas-format.md) with the athlete's status: for each badge " +
        "earned (date) or progress towards it. Includes inactive badges (active: false). For reading only; " +
        "badges never influence the training plan.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    () =>
      run(async () => {
        const [all, game] = await Promise.all([getBadges(true), getGame()]);
        const status = new Map(game.ok ? game.value.badges.map((b) => [b.badge.code, b]) : []);
        return json({
          schema: BADGES_SCHEMA_ID,
          badges: unwrap(all).map((b) => {
            const st = status.get(b.code);
            return {
              code: b.code,
              name: b.name,
              description: b.description,
              icon: b.icon,
              tier: b.tier,
              xp: b.xp,
              hidden: b.hidden,
              active: b.active,
              rule: b.rule,
              created_by: b.createdBy,
              earned_at: st?.earnedAt ?? null,
              progress: st?.progress ?? null,
            };
          }),
        });
      }),
  );

  server.registerTool(
    "upsert_badges",
    {
      title: "Uložit odznaky",
      description:
        "Adds new badges or updates existing ones by code. Input is an atlas.badges/v1 catalog " +
        "({schema, badges:[...]}), rule types as in atlas-format.md. Badges not in the input stay as they are; " +
        "nothing is deleted: to retire a badge send it with active: false. Ask the athlete before writing. " +
        "Returns which badges were added, updated and which are newly earned from past workouts.",
      inputSchema: z.object({
        catalog: z
          .object({ schema: z.string(), badges: z.array(z.unknown()) })
          .describe("atlas.badges/v1 catalog with the badges to add or change."),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    ({ catalog }) =>
      run(async () => {
        const parsed = parseBadgeCatalog(catalog);
        if (!parsed.ok) return fail(`Invalid badge catalog:\n- ${parsed.errors.join("\n- ")}`);
        const before = await getGame();
        const earnedBefore = new Set(
          before.ok ? before.value.badges.filter((b) => b.earnedAt).map((b) => b.badge.code) : [],
        );
        const existing = new Set(unwrap(await getBadges(true)).map((b) => b.code));
        const { supabase, user } = await db();
        const now = new Date().toISOString();
        const { error } = await supabase.from("badges").upsert(
          parsed.badges.map((b) => ({
            user_id: user.id,
            code: b.code,
            name: b.name,
            description: b.description,
            icon: b.icon,
            tier: b.tier,
            xp: b.xp,
            hidden: b.hidden,
            active: b.active,
            rule: b.rule,
            created_by: "coach",
            updated_at: now,
          })),
          { onConflict: "user_id,code" },
        );
        if (error) return fail(describeGameError(error));
        const after = await getGame();
        const newlyEarned = after.ok
          ? after.value.badges
              .filter((b) => b.earnedAt && !earnedBefore.has(b.badge.code))
              .map((b) => ({ code: b.badge.code, name: b.badge.name, earned_at: b.earnedAt }))
          : [];
        return json({
          added: parsed.badges.filter((b) => !existing.has(b.code)).map((b) => b.code),
          updated: parsed.badges.filter((b) => existing.has(b.code)).map((b) => b.code),
          newly_earned: newlyEarned,
        });
      }),
  );
}
