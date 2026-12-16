import "server-only";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { CatalogExercise, Equipment, ExerciseType, MuscleGroup } from "@/lib/exercises/catalog";

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const MISSING = new Set(["42P01", "PGRST205", "42703", "PGRST204"]);

export function describeCatalogError(error: { code?: string; message: string }) {
  if (error.code && MISSING.has(error.code)) {
    return "V databázi chybí číselník cviků. Spusť migraci podle návodu v docs/features/05-ciselnik-cviku.md.";
  }
  return `Chyba databáze: ${error.message}`;
}

export const CATALOG_COLUMNS = "id, code, name, type, muscle_group, equipment, aliases, archived";

type Row = {
  id: string;
  code: string;
  name: string;
  type: string;
  muscle_group: string;
  equipment: string;
  aliases: string[] | null;
  archived: boolean;
};

export function toCatalogExercise(row: Row): CatalogExercise {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    type: row.type as ExerciseType,
    muscleGroup: row.muscle_group as MuscleGroup,
    equipment: row.equipment as Equipment,
    aliases: row.aliases ?? [],
    archived: row.archived,
  };
}

/** The whole catalog including archived exercises (history still points to them), sorted by name. */
export async function getCatalog(): Promise<Result<CatalogExercise[]>> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.from("exercises").select(CATALOG_COLUMNS).order("name").limit(2000);
  if (error) return { ok: false, error: describeCatalogError(error) };
  return { ok: true, value: (data ?? []).map((r) => toCatalogExercise(r as Row)) };
}
