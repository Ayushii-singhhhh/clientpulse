import { z } from "zod";

export const CLIENT_STATUSES = ["lead", "active", "inactive"];

const aliasesField = z
  .union([z.array(z.string()), z.string()])
  .optional()
  .default([])
  .transform((val) => {
    const rawList = Array.isArray(val) ? val : val.split(",");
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
      .array(z.string().max(80, "Each alias must be 80 characters or fewer"))
      .max(20, "You can add up to 20 aliases")
  );

export const clientSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Client name is required")
    .max(120, "Client name must be 120 characters or fewer"),
  company: z
    .string()
    .trim()
    .max(120, "Company must be 120 characters or fewer")
    .optional()
    .default(""),
  phone: z
    .string()
    .trim()
    .max(40, "Phone must be 40 characters or fewer")
    .optional()
    .default(""),
  email: z
    .string()
    .trim()
    .lowercase()
    .refine(
      (val) => val === "" || z.string().email().safeParse(val).success,
      "Please enter a valid email address"
    )
    .optional()
    .default(""),
  address: z
    .string()
    .trim()
    .max(300, "Address must be 300 characters or fewer")
    .optional()
    .default(""),
  aliases: aliasesField,
  status: z.enum(CLIENT_STATUSES).default("active"),
  projectStatus: z
    .string()
    .trim()
    .max(160, "Project status must be 160 characters or fewer")
    .optional()
    .default(""),
  notes: z
    .string()
    .trim()
    .max(5000, "Notes must be 5000 characters or fewer")
    .optional()
    .default(""),
});

/**
 * Escape special regex characters in user-supplied search input.
 * @param {string} value
 * @returns {string}
 */
export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
