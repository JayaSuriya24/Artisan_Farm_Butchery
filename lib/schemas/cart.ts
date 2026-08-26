import { z } from "zod";
import { selectionSchema } from "@/lib/schemas/cut-selection";

/**
 * A cart line as the browser stores it: what was chosen, never what it costs
 * (CLAUDE.md §5). Prices come from the server every time the drawer opens.
 */
export const cartLineSchema = z.object({
  /** Client-generated, so two lines of the same product with different cuts stay distinct. */
  lineId: z.string().min(1),
  selection: selectionSchema,
});

export const cartSchema = z.object({
  lines: z.array(cartLineSchema).max(30),
});

export type CartLine = z.infer<typeof cartLineSchema>;
