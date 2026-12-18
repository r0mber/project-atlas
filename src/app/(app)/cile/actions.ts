"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getGoalList, setGoalStatus, upsertGoals } from "@/lib/data/goals";
import { codeFromName } from "@/lib/exercises/catalog";
import { GOAL_STATUSES, goalInputSchema, type GoalStatus } from "@/lib/goals/schema";

export type GoalActionResult = { ok: true; code: string } | { ok: false; error: string };

function revalidate() {
  revalidatePath("/");
  revalidatePath("/cile");
  revalidatePath("/progres/cvik");
}

/** A code from the title that is not taken yet: "bench-100", "bench-100-2", … */
function freeCode(title: string, taken: Set<string>) {
  const base = (codeFromName(title) || "cil").slice(0, 55).replace(/-+$/, "");
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}

/**
 * Saves a goal from the app. Without `code` a new goal is created (code from the title);
 * with `code` the goal is updated and keeps its status.
 */
export async function saveGoal(input: Record<string, unknown>): Promise<GoalActionResult> {
  await requireUser();
  const list = await getGoalList();
  if (!list.ok) return { ok: false, error: list.error };
  const isNew = !input.code;
  const code = isNew ? freeCode(String(input.title ?? ""), new Set(list.value.map((g) => g.code))) : input.code;
  if (!isNew && !list.value.some((g) => g.code === code)) return { ok: false, error: "Cíl nenalezen." };

  const parsed = goalInputSchema.safeParse({ ...input, code });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue ? `Zkontroluj hodnoty (${issue.path.join(".")}): ${issue.message}` : "Zkontroluj hodnoty." };
  }
  const result = await upsertGoals([parsed.data], "athlete");
  if (!result.ok) return { ok: false, error: result.errors.join(" ") };
  revalidate();
  return { ok: true, code: parsed.data.code };
}

export async function changeGoalStatus(code: string, status: GoalStatus): Promise<GoalActionResult> {
  await requireUser();
  if (!GOAL_STATUSES.includes(status)) return { ok: false, error: "Neznámý stav." };
  const result = await setGoalStatus(code, status);
  if (!result.ok) return result;
  revalidate();
  return { ok: true, code };
}
