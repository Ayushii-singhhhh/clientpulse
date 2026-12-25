import { z } from "zod";

export const ASK_TOPICS = [
  "requirements",
  "interactions",
  "quotations",
  "tasks",
  "clients",
];

const optionalDateStr = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((val) => {
    if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return null;
    return val;
  });

export const ASK_TIMEFRAMES = [
  "today",
  "yesterday",
  "tomorrow",
  "this_week",
  "last_week",
  "custom",
];

export const askClassificationSchema = z.object({
  mode: z.enum(["question", "command", "clarification", "unsupported"]),
  message: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  topic: z
    .enum(ASK_TOPICS)
    .nullable()
    .optional()
    .transform((v) => v || "tasks"),
  clientName: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  status: z
    .string()
    .trim()
    .lowercase()
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  timeframe: z
    .enum(ASK_TIMEFRAMES)
    .nullable()
    .optional()
    .transform((v) => v || null),
  fromDate: optionalDateStr,
  toDate: optionalDateStr,
});

export const askAnswerSchema = z.object({
  answer: z
    .string()
    .trim()
    .min(1)
    .transform((v) => v),
});
