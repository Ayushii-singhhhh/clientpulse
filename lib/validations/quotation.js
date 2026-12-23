import { z } from "zod";
import { parseISTInputToUTC } from "@/lib/dates";

export const QUOTATION_STATUSES = ["draft", "sent", "accepted", "rejected"];

export const quotationSchema = z.object({
  clientId: z.string().trim().min(1, "Client is required"),
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(200, "Title must be 200 characters or fewer"),
  amount: z.coerce
    .number({ error: "Amount must be a valid number" })
    .finite("Amount must be a valid number")
    .min(0, "Amount cannot be negative"),
  status: z.enum(QUOTATION_STATUSES).default("draft"),
  sentAt: z
    .union([z.date(), z.string(), z.null(), z.undefined()])
    .optional()
    .transform((val) => {
      if (!val || (typeof val === "string" && val.trim() === "")) {
        return null;
      }
      return parseISTInputToUTC(val);
    })
    .refine(
      (val) => val === null || (val instanceof Date && !Number.isNaN(val.getTime())),
      { message: "Please provide a valid sent date" }
    ),
  notes: z
    .string()
    .trim()
    .max(3000, "Notes must be 3000 characters or fewer")
    .optional()
    .default(""),
});

export const quotationStatusSchema = z.object({
  status: z.enum(QUOTATION_STATUSES, {
    error: "Invalid quotation status",
  }),
});
