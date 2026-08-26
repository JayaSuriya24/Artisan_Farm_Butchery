import { z } from "zod";
import { cartLineSchema } from "@/lib/schemas/cart";
import { phoneSchema, pincodeSchema } from "@/lib/schemas/pincode";

/** Step one. Shared by the form and the Server Action (CLAUDE.md §5). */
export const contactSchema = z.object({
  customerName: z.string().trim().min(2, "Enter the name for the delivery.").max(80),
  phone: phoneSchema,
  addressLine1: z.string().trim().min(4, "Enter the door number and street.").max(160),
  addressLine2: z.string().trim().max(160).optional().or(z.literal("")),
  landmark: z.string().trim().max(120).optional().or(z.literal("")),
  pincode: pincodeSchema,
  notes: z.string().trim().max(300).optional().or(z.literal("")),
});

export type Contact = z.infer<typeof contactSchema>;

export const paymentMethodSchema = z.enum(["UPI", "CARD", "NETBANKING", "COD"]);

export const placeOrderSchema = z
  .object({
    contact: contactSchema,
    lines: z.array(cartLineSchema).min(1, "Your cart is empty."),
    reservationToken: z.string().min(1, "Choose a delivery window."),
    paymentMethod: paymentMethodSchema,
    /** What the browser last displayed. Compared against the server's figure, never trusted. */
    clientTotalPaise: z.number().int().nonnegative(),
    /** Required for COD only. Mock OTP in development — see the README. */
    otpCode: z.string().trim().optional(),
    /** OQ-2: the customer must acknowledge that the final charge can move either way. */
    acceptsWeightVariance: z.literal(true, {
      message: "Please confirm you understand the final weight may differ.",
    }),
  })
  .refine((value) => value.paymentMethod !== "COD" || (value.otpCode ?? "").length > 0, {
    message: "Enter the code we sent to your phone.",
    path: ["otpCode"],
  });

export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;

export const orderLookupSchema = z.object({
  orderNumber: z.string().trim().min(1),
  phone: phoneSchema,
});
