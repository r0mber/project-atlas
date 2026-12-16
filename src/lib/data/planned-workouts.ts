import "server-only";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { plannedWorkoutSchema, type PlannedWorkout } from "@/lib/schemas/plan";

export type QueuedWorkout = {
  id: string;
  position: number;
  title: string;
  trainerNote: string | null;
  importedAt: string;
  workout: PlannedWorkout;
};

export type QueueResult = { ok: true; items: QueuedWorkout[] } | { ok: false; error: string };

/** Postgres / PostgREST codes for "table does not exist". */
const MISSING_TABLE = new Set(["42P01", "PGRST205"]);

export function describeDbError(error: { code?: string; message: string }) {
  if (error.code && MISSING_TABLE.has(error.code)) {
    return "V databázi chybí tabulka planned_workouts. Spusť migraci podle návodu v docs/features/01-import-treninku.md.";
  }
  return `Chyba databáze: ${error.message}`;
}

/** Queued workouts of the signed-in user, first one is the next workout. */
export async function getQueue(): Promise<QueueResult> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("planned_workouts")
    .select("id, position, title, trainer_note, imported_at, workout")
    .eq("status", "queued")
    .order("position", { ascending: true });

  if (error) return { ok: false, error: describeDbError(error) };

  const items: QueuedWorkout[] = [];
  for (const row of data ?? []) {
    const parsed = plannedWorkoutSchema.safeParse(row.workout);
    if (!parsed.success) continue; // Rows are validated on import; skip anything unexpected.
    items.push({
      id: row.id,
      position: row.position,
      title: row.title,
      trainerNote: row.trainer_note,
      importedAt: row.imported_at,
      workout: parsed.data,
    });
  }
  return { ok: true, items };
}
