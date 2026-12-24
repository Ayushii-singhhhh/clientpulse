import { z } from "zod";
import { INTERACTION_TYPES } from "@/lib/validations/interaction";
import { TASK_TYPES, TASK_PRIORITIES } from "@/lib/validations/task";
import { QUOTATION_STATUSES } from "@/lib/validations/quotation";

export const voiceTranscriptRequestSchema = z.object({
  transcript: z
    .string()
    .trim()
    .min(2, "Please record or type a command before parsing")
    .max(4000, "Transcript must be 4000 characters or fewer"),
});

export const voiceParsedOutputSchema = z.object({
  createNewClient: z
    .boolean()
    .nullable()
    .optional()
    .transform((v) => Boolean(v)),
  clientName: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  companyName: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  phone: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  email: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  interaction: z
    .object({
      type: z
        .enum(INTERACTION_TYPES)
        .nullable()
        .optional()
        .transform((v) => v || "note"),
      title: z
        .string()
        .trim()
        .nullable()
        .optional()
        .transform((v) => (v && v.length > 0 ? v : null)),
      details: z
        .string()
        .trim()
        .nullable()
        .optional()
        .transform((v) => (v && v.length > 0 ? v : null)),
      requirements: z
        .array(z.string().trim())
        .nullable()
        .optional()
        .transform((arr) => (arr || []).filter(Boolean)),
      occurredAt: z
        .string()
        .trim()
        .nullable()
        .optional()
        .transform((v) => (v && v.length > 0 ? v : null)),
    })
    .nullable()
    .optional()
    .transform((v) => v || null),
  tasks: z
    .array(
      z.object({
        title: z.string().trim().min(1),
        type: z
          .enum(TASK_TYPES)
          .nullable()
          .optional()
          .transform((v) => v || "task"),
        dueDate: z
          .string()
          .trim()
          .nullable()
          .optional()
          .transform((v) => (v && v.length > 0 ? v : null)),
        reminderAt: z
          .string()
          .trim()
          .nullable()
          .optional()
          .transform((v) => (v && v.length > 0 ? v : null)),
        priority: z
          .enum(TASK_PRIORITIES)
          .nullable()
          .optional()
          .transform((v) => v || "medium"),
      })
    )
    .nullable()
    .optional()
    .transform((arr) => arr || []),
  quotation: z
    .object({
      title: z
        .string()
        .trim()
        .nullable()
        .optional()
        .transform((v) => (v && v.length > 0 ? v : null)),
      amount: z
        .number()
        .finite()
        .min(0)
        .nullable()
        .optional()
        .transform((v) => (typeof v === "number" ? v : null)),
      status: z
        .enum(QUOTATION_STATUSES)
        .nullable()
        .optional()
        .transform((v) => v || "draft"),
    })
    .nullable()
    .optional()
    .transform((v) => v || null),
});

export const voiceConfirmSchema = z.object({
  forceSave: z.boolean().optional().default(false),
  clientMode: z.enum(["existing", "new", "none"]),
  clientId: z.string().trim().nullable().optional().default(null),
  newClientName: z
    .string()
    .trim()
    .max(120, "Client name is too long")
    .nullable()
    .optional()
    .default(null),
  newClientCompany: z
    .string()
    .trim()
    .max(120, "Company name is too long")
    .nullable()
    .optional()
    .default(null),
  newClientPhone: z
    .string()
    .trim()
    .max(40, "Phone is too long")
    .nullable()
    .optional()
    .default(null),
  newClientEmail: z
    .string()
    .trim()
    .lowercase()
    .refine(
      (val) => !val || z.string().email().safeParse(val).success,
      "Please enter a valid email address"
    )
    .nullable()
    .optional()
    .default(null),
  interaction: z
    .object({
      include: z.boolean().optional().default(false),
      type: z
        .enum(INTERACTION_TYPES)
        .nullable()
        .optional()
        .transform((v) => v || "note"),
      title: z
        .string()
        .trim()
        .max(200, "Interaction title must be 200 characters or fewer")
        .nullable()
        .optional()
        .transform((v) => v || ""),
      details: z
        .string()
        .trim()
        .max(5000, "Interaction details are too long")
        .nullable()
        .optional()
        .transform((v) => v || ""),
      requirements: z
        .union([z.array(z.string()), z.string()])
        .nullable()
        .optional()
        .transform((v) => v ?? []),
      occurredAt: z
        .string()
        .trim()
        .nullable()
        .optional()
        .transform((v) => (v && v.length > 0 ? v : null)),
    })
    .nullable()
    .optional()
    .default(null),
  tasks: z
    .array(
      z.object({
        title: z
          .string()
          .trim()
          .min(1, "Task title is required")
          .max(200, "Task title must be 200 characters or fewer"),
        type: z
          .enum(TASK_TYPES)
          .nullable()
          .optional()
          .transform((v) => v || "task"),
        dueDate: z
          .string()
          .trim()
          .nullable()
          .optional()
          .transform((v) => (v && v.length > 0 ? v : null)),
        reminderAt: z
          .string()
          .trim()
          .nullable()
          .optional()
          .transform((v) => (v && v.length > 0 ? v : null)),
        priority: z
          .enum(TASK_PRIORITIES)
          .nullable()
          .optional()
          .transform((v) => v || "medium"),
      })
    )
    .nullable()
    .optional()
    .transform((v) => v ?? []),
  quotation: z
    .object({
      include: z.boolean().optional().default(false),
      title: z
        .string()
        .trim()
        .max(200, "Quotation title must be 200 characters or fewer")
        .nullable()
        .optional()
        .transform((v) => v || ""),
      amount: z
        .union([z.number(), z.string(), z.null()])
        .optional()
        .transform((v) => {
          if (v === null || v === undefined || v === "") return null;
          const n = Number(v);
          return Number.isFinite(n) ? n : NaN;
        }),
      status: z
        .enum(QUOTATION_STATUSES)
        .nullable()
        .optional()
        .transform((v) => v || "draft"),
    })
    .nullable()
    .optional()
    .default(null),
});

export const undoVoiceSchema = z.object({
  clientId: z.string().trim().nullable().optional().default(null),
  interactionId: z.string().trim().nullable().optional().default(null),
  taskIds: z.array(z.string().trim()).optional().default([]),
  quotationId: z.string().trim().nullable().optional().default(null),
});
