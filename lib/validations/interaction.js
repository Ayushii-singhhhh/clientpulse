import { z } from "zod";
import { parseISTInputToUTC } from "@/lib/dates";

export const INTERACTION_TYPES = [
  "call",
  "meeting",
  "message",
  "note",
  "requirement",
  "update",
];

export const INTERACTION_SOURCES = ["manual", "voice"];

const requirementsField = z
  .union([z.array(z.string()), z.string()])
  .optional()
  .default([])
  .transform((val) => {
    const rawList = Array.isArray(val) ? val : val.split(/\r?\n/);
    const seen = new Set();
    const cleaned = [];
    for (const item of rawList) {
      const trimmed = item.trim();
      if (trimmed && !seen.has(trimmed.toLowerCase())) {
        seen.add(trimmed.toLowerCase());
        cleaned.push(trimmed);
      }
    }
    return cleaned;
  })
  .pipe(
    z
      .array(z.string().max(300, "Each requirement must be 300 characters or fewer"))
      .max(50, "You can add up to 50 requirements per interaction")
  );

export const interactionSchema = z.object({
  clientId: z.string().trim().min(1, "Client is required"),
  type: z.enum(INTERACTION_TYPES, {
    error: "Please select a valid interaction type",
  }),
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(200, "Title must be 200 characters or fewer"),
  details: z
    .string()
    .trim()
    .max(5000, "Details must be 5000 characters or fewer")
    .optional()
    .default(""),
  requirements: requirementsField,
  occurredAt: z
    .union([z.date(), z.string(), z.null(), z.undefined()])
    .optional()
    .transform((val) => {
      if (!val) return new Date();
      return parseISTInputToUTC(val);
    })
    .refine((val) => val instanceof Date && !Number.isNaN(val.getTime()), {
      message: "Please provide a valid date and time",
    }),
  source: z.enum(INTERACTION_SOURCES).optional().default("manual"),
});
