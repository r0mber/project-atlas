import { z } from "zod";
import { exerciseCodeSchema, newExerciseSchema } from "./plan";

/**
 * Exercise list from the trainer, to fill the catalog (Číselník cviků → Import od trenéra).
 * Documented in docs/trainer/prompt-ciselnik.md.
 */
export const CATALOG_SCHEMA_ID = "atlas.exercises/v1";

export const catalogImportSchema = z
  .object({
    schema: z.literal(CATALOG_SCHEMA_ID),
    exercises: z
      .array(
        newExerciseSchema.extend({
          exercise_id: exerciseCodeSchema,
          aliases: z.array(z.string().trim().min(1).max(120)).max(10).optional(),
        }),
      )
      .min(1)
      .max(300),
  })
  .strict();

export type CatalogImport = z.infer<typeof catalogImportSchema>;
