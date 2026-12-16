"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CATALOG_COLUMNS, describeCatalogError, toCatalogExercise } from "@/lib/data/exercises";
import { EQUIPMENT, MUSCLE_GROUPS, codeFromName, matchByName, type CatalogExercise } from "@/lib/exercises/catalog";
import { catalogImportSchema } from "@/lib/schemas/exercises";

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const fields = {
  name: z.string().trim().min(1, "Napiš název cviku.").max(120),
  muscleGroup: z.enum(Object.keys(MUSCLE_GROUPS) as [keyof typeof MUSCLE_GROUPS]),
  equipment: z.enum(Object.keys(EQUIPMENT) as [keyof typeof EQUIPMENT]),
};

const createSchema = z.object({ ...fields, type: z.enum(["strength", "cardio"]) });
const updateSchema = z.object({ ...fields, archived: z.boolean() }).partial();

export type NewExerciseInput = z.input<typeof createSchema>;
export type ExerciseUpdate = z.input<typeof updateSchema>;

function dbError(error: { code?: string; message: string }) {
  if (error.code === "23505") return "Cvik s tímhle názvem už v číselníku je.";
  return describeCatalogError(error);
}

/** Adds an exercise to the catalog. The code is made from the name and never changes. */
export async function createExercise(input: NewExerciseInput): Promise<Result<CatalogExercise>> {
  const user = await requireUser();
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Neplatná data." };
  const e = parsed.data;

  const base = codeFromName(e.name) || "cvik";
  const supabase = await createClient();
  const { data: taken, error: takenError } = await supabase
    .from("exercises")
    .select("code")
    .like("code", `${base}%`);
  if (takenError) return { ok: false, error: dbError(takenError) };
  const used = new Set((taken ?? []).map((r) => r.code));
  let code = base;
  for (let n = 2; used.has(code); n++) code = `${base.slice(0, 56)}-${n}`;

  const { data, error } = await supabase
    .from("exercises")
    .insert({
      user_id: user.id,
      code,
      name: e.name,
      type: e.type,
      muscle_group: e.type === "cardio" ? "cardio" : e.muscleGroup,
      equipment: e.equipment,
    })
    .select(CATALOG_COLUMNS)
    .single();
  if (error) return { ok: false, error: dbError(error) };

  revalidatePath("/cviky");
  return { ok: true, value: toCatalogExercise(data) };
}

/** Rename, change group or equipment, archive / restore. */
export async function updateCatalogExercise(id: string, patch: ExerciseUpdate): Promise<Result<CatalogExercise>> {
  await requireUser();
  const parsed = updateSchema.safeParse(patch);
  if (!z.uuid().safeParse(id).success || !parsed.success) {
    return { ok: false, error: parsed.error?.issues[0]?.message ?? "Neplatná data." };
  }
  const p = parsed.data;
  const row: Record<string, unknown> = {};
  if (p.name !== undefined) row.name = p.name;
  if (p.muscleGroup !== undefined) row.muscle_group = p.muscleGroup;
  if (p.equipment !== undefined) row.equipment = p.equipment;
  if (p.archived !== undefined) row.archived = p.archived;

  const supabase = await createClient();
  if (p.name !== undefined) {
    // Keep the old name as an alias, so old plans and history written by name still pair.
    const { data: current, error: currentError } = await supabase
      .from("exercises")
      .select("name, aliases")
      .eq("id", id)
      .single();
    if (currentError) return { ok: false, error: dbError(currentError) };
    const old = current.name.toLowerCase();
    if (old !== p.name.toLowerCase() && !current.aliases?.includes(old)) row.aliases = [...(current.aliases ?? []), old];
  }
  const { data, error } = await supabase.from("exercises").update(row).eq("id", id).select(CATALOG_COLUMNS).single();
  if (error) return { ok: false, error: dbError(error) };

  revalidatePath("/cviky");
  return { ok: true, value: toCatalogExercise(data) };
}

export type CatalogImportResult = {
  added: CatalogExercise[];
  /** Already in the catalog (same code or same name), left as they are. */
  existing: string[];
};

/** Adds exercises from the trainer's list (atlas.exercises/v1). Existing ones are not changed. */
export async function importCatalog(raw: string): Promise<Result<CatalogImportResult>> {
  const user = await requireUser();
  const text = raw.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/, "$1");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "Tohle není platný JSON. Vlož celý blok od trenéra." };
  }
  const parsed = catalogImportSchema.safeParse(data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: `${issue?.path.join(" › ") || "Seznam"}: ${issue?.message ?? "neplatný formát"}` };
  }

  const supabase = await createClient();
  const { data: rows, error } = await supabase.from("exercises").select(CATALOG_COLUMNS).limit(2000);
  if (error) return { ok: false, error: dbError(error) };
  const catalog = (rows ?? []).map(toCatalogExercise);
  const codes = new Set(catalog.map((e) => e.code));

  const existing: string[] = [];
  const fresh: typeof parsed.data.exercises = [];
  for (const e of parsed.data.exercises) {
    const known = codes.has(e.exercise_id) ? e : matchByName([...catalog, ...fresh.map((f) => ({ ...f, aliases: [] }))], e.name);
    if (known) {
      existing.push(e.name);
      continue;
    }
    codes.add(e.exercise_id);
    fresh.push(e);
  }

  if (!fresh.length) return { ok: true, value: { added: [], existing } };
  const { data: inserted, error: insertError } = await supabase
    .from("exercises")
    .insert(
      fresh.map((e) => ({
        user_id: user.id,
        code: e.exercise_id,
        name: e.name,
        type: e.type,
        muscle_group: e.type === "cardio" ? "cardio" : e.muscle_group,
        equipment: e.equipment,
        aliases: (e.aliases ?? []).map((a) => a.toLowerCase()),
      })),
    )
    .select(CATALOG_COLUMNS);
  if (insertError) return { ok: false, error: dbError(insertError) };

  revalidatePath("/cviky");
  return { ok: true, value: { added: (inserted ?? []).map(toCatalogExercise), existing } };
}
