import "server-only";
import { db } from "@/lib/db";
import { evaluateGoal, type GoalData, type GoalProgress } from "@/lib/goals/evaluate";
import { goalInputSchema, isExerciseGoal, type Goal, type GoalInput } from "@/lib/goals/schema";
import { smoothWeights, weightsByDay, type SmoothedPoint } from "@/lib/progress/body";
import { pragueDay, todayKey } from "@/lib/progress/dates";
import type { ProgressSet } from "@/lib/progress/stats";
import { getCatalog } from "./exercises";
import { getBodyWeights, getProgressSets, getWorkoutDays } from "./progress";

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export const GOALS_MIGRATION = "20261228000000_goals.sql";
const MISSING_TABLE = new Set(["42P01", "PGRST205"]);
const MISSING_COLUMN = new Set(["42703", "PGRST204"]);

export function describeGoalsError(error: { code?: string; message: string }) {
  if (error.code && MISSING_TABLE.has(error.code)) {
    return `V databázi chybí tabulka pro cíle. Spusť v Supabase migraci ${GOALS_MIGRATION}.`;
  }
  return `Chyba databáze: ${error.message}`;
}

const COLUMNS = "code, title, type, exercise_id, target, due, status, achieved_at, note, created_by, created_at";

type Row = {
  code: string;
  title: string;
  type: string;
  exercise_id: string | null;
  target: unknown;
  due: string | null;
  status: string;
  achieved_at: string | null;
  note: string | null;
  created_by: string;
  created_at: string;
};

function toGoal(r: Row): Goal | null {
  const parsed = goalInputSchema.safeParse({
    code: r.code,
    title: r.title,
    type: r.type,
    exercise_id: r.exercise_id,
    target: r.target ?? {},
    due: r.due,
    note: r.note,
  });
  if (!parsed.success) return null;
  return {
    ...parsed.data,
    exercise_id: r.exercise_id,
    due: r.due,
    note: r.note,
    status: r.status as Goal["status"],
    achieved_at: r.achieved_at,
    created_by: r.created_by === "coach" ? "coach" : "athlete",
    created_day: pragueDay(r.created_at),
  } as Goal;
}

/** Every stored goal (rows that don't validate are left out), oldest first. */
export async function getGoalList(): Promise<Result<Goal[]>> {
  const { supabase } = await db();
  const { data, error } = await supabase.from("goals").select(COLUMNS).order("created_at").limit(500);
  if (error) return { ok: false, error: describeGoalsError(error) };
  return { ok: true, value: ((data ?? []) as Row[]).map(toGoal).filter((g): g is Goal => g !== null) };
}

/** Waist readings (column body_weights.waist_cm); empty until that column exists. */
async function getWaistReadings(): Promise<{ day: string; kg: number }[]> {
  const { supabase } = await db();
  const out: { day: string; kg: number }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("body_weights")
      .select("day, waist_cm")
      .not("waist_cm", "is", null)
      .order("day")
      .range(from, from + 999);
    if (error) {
      if (error.code && (MISSING_TABLE.has(error.code) || MISSING_COLUMN.has(error.code))) return [];
      throw new Error(error.message);
    }
    for (const r of (data ?? []) as { day: string; waist_cm: unknown }[]) {
      const cm = Number(r.waist_cm);
      if (Number.isFinite(cm) && cm > 0) out.push({ day: String(r.day), kg: cm });
    }
    if (!data || data.length < 1000) break;
  }
  return out;
}

export type GoalWithProgress = Goal & { progress: GoalProgress; exerciseName: string | null };

/**
 * Goals with their progress. Active goals the data show as met are marked `achieved`
 * (with the day they were met) and saved. Data are loaded only for the goal types present;
 * pass `sets` when the page has them already.
 */
export async function getGoals(preloaded: { sets?: ProgressSet[] } = {}): Promise<Result<GoalWithProgress[]>> {
  const list = await getGoalList();
  if (!list.ok) return list;
  const goals = list.value;
  if (!goals.length) return { ok: true, value: [] };

  const has = (...types: Goal["type"][]) => goals.some((g) => types.includes(g.type));
  const needSets = has("e1rm", "sets_reps_weight", "reps");
  const [sets, weights, waist, days, catalog] = await Promise.all([
    needSets && !preloaded.sets ? getProgressSets() : null,
    has("body_weight") ? getBodyWeights() : null,
    has("waist_cm") ? getWaistReadings().catch(() => []) : [],
    has("workouts_count") ? getWorkoutDays() : null,
    needSets ? getCatalog() : null,
  ]);
  if (sets && !sets.ok) return sets;
  if (weights && !weights.ok) return weights;
  if (days && !days.ok) return days;

  const data: GoalData = {
    sets: preloaded.sets ?? (sets?.ok ? sets.value : []),
    weights: weights?.ok ? smoothWeights(weightsByDay(weights.value)) : [],
    waist: smoothWeights(waist as { day: string; kg: number }[], 14) as SmoothedPoint[],
    workoutDays: days?.ok ? days.value.map((d) => pragueDay(d.startedAt)) : [],
    today: todayKey(),
  };
  const names = new Map(catalog?.ok ? catalog.value.map((e) => [e.code, e.name]) : []);

  const out: GoalWithProgress[] = [];
  const newlyMet: GoalWithProgress[] = [];
  for (const goal of goals) {
    const progress = evaluateGoal(goal, data);
    const item: GoalWithProgress = {
      ...goal,
      progress,
      exerciseName: goal.exercise_id ? (names.get(goal.exercise_id) ?? goal.exercise_id) : null,
    };
    if (goal.status === "active" && progress.metOn) {
      item.status = "achieved";
      item.achieved_at = progress.metOn;
      newlyMet.push(item);
    }
    out.push(item);
  }

  if (newlyMet.length) {
    const { supabase, user } = await db();
    for (const g of newlyMet) {
      await supabase
        .from("goals")
        .update({ status: "achieved", achieved_at: g.achieved_at, updated_at: new Date().toISOString() })
        .eq("user_id", user.id)
        .eq("code", g.code)
        .eq("status", "active");
    }
  }
  return { ok: true, value: out };
}

/** Active goals first (nearest deadline first), then achieved (newest first), then dropped. */
export function sortGoals<T extends Goal>(goals: T[]) {
  const rank = { active: 0, achieved: 1, dropped: 2 } as const;
  return [...goals].sort(
    (a, b) =>
      rank[a.status] - rank[b.status] ||
      (a.status === "achieved" ? (b.achieved_at ?? "").localeCompare(a.achieved_at ?? "") : 0) ||
      (a.due ?? "9999").localeCompare(b.due ?? "9999") ||
      a.title.localeCompare(b.title, "cs"),
  );
}

export type UpsertResult = { added: string[]; updated: string[] };

/**
 * Adds goals or updates them by `code`. Never deletes. A missing `status` keeps the stored one
 * (new goals start active); `achieved` without a date gets today.
 */
export async function upsertGoals(
  inputs: GoalInput[],
  createdBy: "athlete" | "coach",
): Promise<{ ok: true; value: UpsertResult } | { ok: false; errors: string[] }> {
  const existing = await getGoalRowsByCode();
  if (!existing.ok) return { ok: false, errors: [existing.error] };

  const errors: string[] = [];
  const codes = inputs.map((g) => g.code);
  codes.forEach((c, i) => {
    if (codes.indexOf(c) !== i) errors.push(`Kód ${c} je v zadání víckrát.`);
  });
  if (inputs.some((g) => isExerciseGoal(g.type))) {
    const catalog = await getCatalog();
    if (!catalog.ok) return { ok: false, errors: [catalog.error] };
    const byCode = new Map(catalog.value.map((e) => [e.code, e]));
    for (const g of inputs) {
      if (!g.exercise_id) continue;
      const ex = byCode.get(g.exercise_id);
      if (!ex) errors.push(`${g.code}: cvik ${g.exercise_id} není v číselníku.`);
      else if (ex.type !== "strength") errors.push(`${g.code}: ${ex.name} je kardio, cíl jde jen u silového cviku.`);
    }
  }
  if (errors.length) return { ok: false, errors };

  const { supabase, user } = await db();
  const today = todayKey();
  const now = new Date().toISOString();
  const result: UpsertResult = { added: [], updated: [] };

  for (const g of inputs) {
    const before = existing.value.get(g.code);
    const status = g.status ?? (before?.status as Goal["status"] | undefined) ?? "active";
    const achievedAt =
      status === "achieved" ? (g.achieved_at ?? (before?.status === "achieved" ? before.achieved_at : null) ?? today) : null;
    const row = {
      title: g.title,
      type: g.type,
      exercise_id: g.exercise_id ?? null,
      target: g.target,
      due: g.due ?? null,
      status,
      achieved_at: achievedAt,
      note: g.note === undefined ? (before?.note ?? null) : g.note || null,
      updated_at: now,
    };
    if (before) {
      const { error } = await supabase.from("goals").update(row).eq("user_id", user.id).eq("code", g.code);
      if (error) return { ok: false, errors: [describeGoalsError(error)] };
      result.updated.push(g.code);
    } else {
      const { error } = await supabase
        .from("goals")
        .insert({ ...row, user_id: user.id, code: g.code, created_by: createdBy });
      if (error) return { ok: false, errors: [describeGoalsError(error)] };
      result.added.push(g.code);
    }
  }
  return { ok: true, value: result };
}

async function getGoalRowsByCode(): Promise<Result<Map<string, Pick<Row, "status" | "achieved_at" | "note">>>> {
  const { supabase } = await db();
  const { data, error } = await supabase.from("goals").select("code, status, achieved_at, note").limit(1000);
  if (error) return { ok: false, error: describeGoalsError(error) };
  return {
    ok: true,
    value: new Map(((data ?? []) as (Pick<Row, "code" | "status" | "achieved_at" | "note">)[]).map((r) => [r.code, r])),
  };
}

/** Changes only the status: achieved (today), dropped, or active again. */
export async function setGoalStatus(code: string, status: Goal["status"]): Promise<Result<null>> {
  const { supabase, user } = await db();
  const { data, error } = await supabase
    .from("goals")
    .update({
      status,
      achieved_at: status === "achieved" ? todayKey() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", user.id)
    .eq("code", code)
    .select("code");
  if (error) return { ok: false, error: describeGoalsError(error) };
  if (!data?.length) return { ok: false, error: "Cíl nenalezen." };
  return { ok: true, value: null };
}
