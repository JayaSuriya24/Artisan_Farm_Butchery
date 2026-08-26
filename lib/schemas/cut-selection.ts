import { z } from "zod";

/**
 * One schema, two consumers (CLAUDE.md §5): the cut builder validates against this
 * before it enables Add to cart, and the Server Action parses the same shape before
 * it recomputes money. They cannot drift because there is only one of them.
 */

export const CUT_GROUPS = ["CULINARY_STYLE", "FAT_TRIM", "BONE_RATIO"] as const;
export type CutGroupCode = (typeof CUT_GROUPS)[number];

/** Exactly one selection from each group is required for a weight-based product. */
export const weightSelectionSchema = z.object({
  kind: z.literal("WEIGHT"),
  productSlug: z.string().min(1),
  chosenG: z.number().int().positive(),
  cutCodes: z.object({
    CULINARY_STYLE: z.string().min(1),
    FAT_TRIM: z.string().min(1),
    BONE_RATIO: z.string().min(1),
  }),
});

export const countSelectionSchema = z.object({
  kind: z.literal("COUNT"),
  productSlug: z.string().min(1),
  quantityUnits: z.number().int().positive(),
});

export const selectionSchema = z.discriminatedUnion("kind", [weightSelectionSchema, countSelectionSchema]);

export type WeightSelection = z.infer<typeof weightSelectionSchema>;
export type CountSelection = z.infer<typeof countSelectionSchema>;
export type Selection = z.infer<typeof selectionSchema>;

/** The weight dial only ever offers valid steps, but a Server Action cannot assume that. */
export function isWeightOnStep(chosenG: number, minG: number, maxG: number, stepG: number): boolean {
  if (chosenG < minG || chosenG > maxG) return false;
  return (chosenG - minG) % stepG === 0;
}
