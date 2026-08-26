import { z } from "zod";

/**
 * Indian pincodes are six digits and never start with zero. Validated at the field
 * and again in the Server Action from the same schema (CLAUDE.md §5).
 */
export const pincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9][0-9]{5}$/, "Enter a six-digit pincode.");

export const pincodeLookupSchema = z.object({ pincode: pincodeSchema });

/** Indian mobile numbers, stored canonically as +91 followed by ten digits. */
export const phoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^(\+91)?[6-9][0-9]{9}$/, "Enter a ten-digit mobile number."))
  .transform((value) => (value.startsWith("+91") ? value : `+91${value}`));

export const waitlistSchema = z.object({
  pincode: pincodeSchema,
  phone: phoneSchema,
});
