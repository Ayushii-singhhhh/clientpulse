import { z } from "zod";
import { parseISTEndOfDayToUTC, parseISTInputToUTC } from "@/lib/dates";

export const TASK_TYPES = ["task", "follow_up", "commitment"];
export const TASK_STATUSES = ["pending", "in_progress", "completed"];
export const TASK_PRIORITIES = ["low", "medium", "high"];
export const TASK_SOURCES = ["manual", "voice"];

export const taskSchema = z.object({
  clientId: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(200, "Title must be 200 characters or fewer"),
  description: z
    .string()
    .trim()
    .max(5000, "Description must be 5000 characters or fewer")
    .optional()
    .default(""),
  type: z.enum(TASK_TYPES).default("task"),
  status: z.enum(TASK_STATUSES).default("pending"),
  priority: z.enum(TASK_PRIORITIES).default("medium"),
  dueDate: z
    .union([z.date(), z.string(), z.null(), z.undefined()])
    .optional()
    .transform((val) => {
      if (!val || (typeof val === "string" && val.trim() === "")) {
        return null;
      }
      return parseISTEndOfDayToUTC(val);
    })
    .refine(
      (val) => val === null || (val instanceof Date && !Number.isNaN(val.getTime())),
      { message: "Please provide a valid due date" }
    ),
  reminderAt: z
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
      { message: "Please provide a valid reminder date and time" }
    ),
  source: z.enum(TASK_SOURCES).optional().default("manual"),
});

export const taskStatusSchema = z.object({
  status: z.enum(TASK_STATUSES, {
    error: "Invalid task status",
  }),
});
