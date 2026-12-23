import { z } from "zod";

export const aiClientSummarySchema = z.object({
  previousDiscussions: z
    .array(z.string().trim())
    .nullable()
    .optional()
    .transform((arr) => (arr || []).filter(Boolean)),
  requirements: z
    .array(z.string().trim())
    .nullable()
    .optional()
    .transform((arr) => (arr || []).filter(Boolean)),
  lastQuotation: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => v || "Not available"),
  pendingCommitments: z
    .array(z.string().trim())
    .nullable()
    .optional()
    .transform((arr) => (arr || []).filter(Boolean)),
  previousMeetings: z
    .array(z.string().trim())
    .nullable()
    .optional()
    .transform((arr) => (arr || []).filter(Boolean)),
  projectStatus: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => v || "Not available"),
  nextRecommendedAction: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => v || "Not available"),
});
