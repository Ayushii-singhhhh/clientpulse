"use server";

import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import connectDB from "@/lib/db";
import { getCurrentUserId } from "@/lib/auth";
import Client from "@/models/Client";
import Interaction from "@/models/Interaction";
import Task from "@/models/Task";
import Quotation from "@/models/Quotation";
import { voiceConfirmSchema, undoVoiceSchema } from "@/lib/validations/voice";
import {
  getISTDateKey,
  parseISTInputToUTC,
  parseISTEndOfDayToUTC,
} from "@/lib/dates";
import {
  createInteraction,
  verifyClientOwnership,
} from "@/lib/services/interactions";
import { createTask } from "@/lib/services/tasks";
import { createQuotation } from "@/lib/services/quotations";

function formatZodIssues(issues) {
  return issues.map((issue) => ({
    path: issue.path.join(".") || "input",
    message: issue.message,
  }));
}

function formatFirstIssueError(issues, fallback) {
  const first = issues[0];
  if (!first) return fallback;
  const path = first.path.join(".");
  return path ? `${path}: ${first.message}` : first.message;
}

function normalizeReqList(reqs) {
  const list = Array.isArray(reqs)
    ? reqs
    : typeof reqs === "string"
    ? reqs.split(/\r?\n/)
    : [];
  return [...new Set(list.map((r) => r.trim().toLowerCase()).filter(Boolean))].sort();
}

function sameStringArrays(a, b) {
  if (a.length !== b.length) return false;
  return a.every((val, idx) => val === b[idx]);
}

export async function confirmVoiceCommandAction(input) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  const parsed = voiceConfirmSchema.safeParse(input);
  if (!parsed.success) {
    console.error(
      "Voice confirm validation failed:",
      formatZodIssues(parsed.error.issues)
    );
    return {
      error: formatFirstIssueError(
        parsed.error.issues,
        "Invalid voice confirmation data"
      ),
    };
  }

  const {
    forceSave,
    clientMode,
    clientId: rawClientId,
    newClientName,
    newClientCompany,
    newClientPhone,
    newClientEmail,
    interaction,
    tasks,
    quotation,
  } = parsed.data;

  const wantsInteraction = Boolean(interaction?.include);
  const wantsQuotation = Boolean(quotation?.include);

  if (wantsInteraction && !interaction.title.trim()) {
    return { error: "interaction.title: Interaction title is required" };
  }

  if (wantsQuotation) {
    if (!quotation.title.trim()) {
      return { error: "quotation.title: Quotation title is required" };
    }
    if (
      quotation.amount === null ||
      Number.isNaN(quotation.amount) ||
      quotation.amount < 0
    ) {
      return {
        error: "quotation.amount: Quotation amount must be 0 or greater",
      };
    }
  }

  if ((wantsInteraction || wantsQuotation) && clientMode === "none") {
    return {
      error:
        "clientMode: Please select or create a client to save an interaction or quotation.",
    };
  }

  if (clientMode === "new" && (!newClientName || !newClientName.trim())) {
    return { error: "newClientName: New client name is required" };
  }

  if (clientMode === "existing" && !rawClientId) {
    return { error: "clientId: Please select an existing client" };
  }

  if (
    clientMode !== "new" &&
    !wantsInteraction &&
    tasks.length === 0 &&
    !wantsQuotation
  ) {
    return {
      error:
        "Nothing selected to save. Enable an interaction, task, or quotation.",
    };
  }

  let createdClientId = null;
  let createdInteractionId = null;
  const createdTaskIds = [];
  let createdQuotationId = null;

  async function rollbackCreatedRecords() {
    const ops = [];
    if (createdQuotationId) {
      ops.push(Quotation.deleteOne({ _id: createdQuotationId, userId }));
    }
    if (createdTaskIds.length > 0) {
      ops.push(Task.deleteMany({ _id: { $in: createdTaskIds }, userId }));
    }
    if (createdInteractionId) {
      ops.push(Interaction.deleteOne({ _id: createdInteractionId, userId }));
    }
    if (createdClientId) {
      ops.push(Client.deleteOne({ _id: createdClientId, userId }));
    }
    if (ops.length > 0) {
      await Promise.allSettled(ops);
    }
  }

  try {
    await connectDB();

    if (clientMode === "existing") {
      const ownsClient = await verifyClientOwnership(userId, rawClientId);
      if (!ownsClient) {
        return { error: "clientId: Selected client was not found" };
      }
    }

    if (!forceSave) {
      const duplicateMessages = [];

      if (clientMode === "new") {
        const targetName = newClientName.trim().toLowerCase();
        const targetCompany = (newClientCompany || "").trim().toLowerCase();
        const existingClients = await Client.find({ userId })
          .select("name company")
          .lean();

        const matchedClient = existingClients.find((c) => {
          const existingName = (c.name || "").trim().toLowerCase();
          const existingCompany = (c.company || "").trim().toLowerCase();
          if (existingName && existingName === targetName) return true;
          if (targetCompany && existingCompany && existingCompany === targetCompany) {
            return true;
          }
          return false;
        });

        if (matchedClient) {
          duplicateMessages.push(
            `A client matching "${matchedClient.name}"${
              matchedClient.company ? ` (${matchedClient.company})` : ""
            } already exists.`
          );
        }
      }

      if (wantsInteraction && clientMode === "existing") {
        const targetOccurredAt = interaction.occurredAt
          ? parseISTInputToUTC(interaction.occurredAt)
          : new Date();
        const istDateKey = getISTDateKey(targetOccurredAt);
        const dayStart = parseISTInputToUTC(istDateKey);
        const dayEnd = parseISTEndOfDayToUTC(istDateKey);

        const existingInteractions = await Interaction.find({
          userId,
          clientId: rawClientId,
          source: "voice",
          occurredAt: { $gte: dayStart, $lte: dayEnd },
        })
          .select("title requirements")
          .lean();

        const incomingTitle = interaction.title.trim().toLowerCase();
        const incomingReqs = normalizeReqList(interaction.requirements);

        const hasIntDup = existingInteractions.some(
          (doc) =>
            (doc.title || "").trim().toLowerCase() === incomingTitle &&
            sameStringArrays(normalizeReqList(doc.requirements), incomingReqs)
        );

        if (hasIntDup) {
          duplicateMessages.push(
            `A voice interaction titled "${interaction.title.trim()}" with the same requirements already exists for this client on ${istDateKey} (IST).`
          );
        }
      }

      if (tasks.length > 0) {
        const openTasks = await Task.find({
          userId,
          status: { $ne: "completed" },
        })
          .select("title dueDate")
          .lean();

        for (const taskItem of tasks) {
          const incomingTitle = taskItem.title.trim().toLowerCase();
          const incomingDueKey = taskItem.dueDate
            ? getISTDateKey(parseISTEndOfDayToUTC(taskItem.dueDate))
            : "";

          const hasTaskDup = openTasks.some((doc) => {
            const existingTitle = (doc.title || "").trim().toLowerCase();
            const existingDueKey = doc.dueDate ? getISTDateKey(doc.dueDate) : "";
            return (
              existingTitle === incomingTitle &&
              existingDueKey === incomingDueKey
            );
          });

          if (hasTaskDup) {
            duplicateMessages.push(
              `An open task titled "${taskItem.title.trim()}"${
                incomingDueKey ? ` due on ${incomingDueKey}` : ""
              } already exists.`
            );
          }
        }
      }

      if (duplicateMessages.length > 0) {
        return {
          duplicateWarning: {
            messages: duplicateMessages,
          },
        };
      }
    }

    let resolvedClientId = null;
    let resolvedClientName = "";

    if (clientMode === "new") {
      const createdClient = await Client.create({
        userId,
        name: newClientName.trim(),
        company: newClientCompany?.trim() || "",
        phone: newClientPhone?.trim() || "",
        email: newClientEmail?.trim().toLowerCase() || "",
        status: "active",
      });
      createdClientId = createdClient._id.toString();
      resolvedClientId = createdClientId;
      resolvedClientName = createdClient.name;
    } else if (clientMode === "existing") {
      resolvedClientId = rawClientId;
      const existingClientDoc = await Client.findOne({
        _id: rawClientId,
        userId,
      })
        .select("name")
        .lean();
      resolvedClientName = existingClientDoc?.name || "";
    }

    let createdInteraction = null;
    if (wantsInteraction) {
      const intResult = await createInteraction({
        userId,
        clientId: resolvedClientId,
        type: interaction.type,
        title: interaction.title,
        details: interaction.details || "",
        requirements: interaction.requirements || [],
        occurredAt: interaction.occurredAt || null,
        source: "voice",
      });

      if (intResult.error) {
        await rollbackCreatedRecords();
        return { error: intResult.error };
      }
      createdInteraction = intResult.interaction;
      createdInteractionId = createdInteraction.id;
    }

    const createdTasks = [];
    for (const taskItem of tasks) {
      const taskResult = await createTask({
        userId,
        clientId: resolvedClientId,
        title: taskItem.title,
        type: taskItem.type,
        priority: taskItem.priority,
        dueDate: taskItem.dueDate || null,
        reminderAt: taskItem.reminderAt || null,
        source: "voice",
      });

      if (taskResult.error) {
        await rollbackCreatedRecords();
        return { error: taskResult.error };
      }
      createdTasks.push(taskResult.task);
      createdTaskIds.push(taskResult.task.id);
    }

    let createdQuotation = null;
    if (wantsQuotation) {
      const quoResult = await createQuotation({
        userId,
        clientId: resolvedClientId,
        title: quotation.title,
        amount: quotation.amount,
        status: quotation.status || "draft",
      });

      if (quoResult.error) {
        await rollbackCreatedRecords();
        return { error: quoResult.error };
      }
      createdQuotation = quoResult.quotation;
      createdQuotationId = createdQuotation.id;
    }

    revalidatePath("/");
    revalidatePath("/clients");
    revalidatePath("/tasks");
    revalidatePath("/timeline");
    if (resolvedClientId) {
      revalidatePath(`/clients/${resolvedClientId}`);
    }

    return {
      success: true,
      summary: {
        clientId: resolvedClientId,
        clientName: resolvedClientName,
        createdClient: clientMode === "new" && Boolean(createdClientId),
        createdInteraction: Boolean(createdInteraction),
        createdTasksCount: createdTasks.length,
        createdQuotation: Boolean(createdQuotation),
        savedAtIso: new Date().toISOString(),
        undoPayload: {
          clientId: createdClientId,
          interactionId: createdInteractionId,
          taskIds: createdTaskIds,
          quotationId: createdQuotationId,
        },
      },
    };
  } catch (error) {
    await rollbackCreatedRecords();
    console.error("Confirm voice command error:", error?.message || "Unknown error");
    return { error: "Unable to save voice command items right now" };
  }
}

export async function undoVoiceCommandAction(input) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  const parsed = undoVoiceSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Invalid undo request" };
  }

  const { clientId, interactionId, taskIds, quotationId } = parsed.data;

  try {
    await connectDB();
    const ops = [];

    if (quotationId && mongoose.Types.ObjectId.isValid(quotationId)) {
      ops.push(Quotation.deleteOne({ _id: quotationId, userId }));
    }

    const validTaskIds = taskIds.filter((id) =>
      mongoose.Types.ObjectId.isValid(id)
    );
    if (validTaskIds.length > 0) {
      ops.push(Task.deleteMany({ _id: { $in: validTaskIds }, userId }));
    }

    if (interactionId && mongoose.Types.ObjectId.isValid(interactionId)) {
      ops.push(Interaction.deleteOne({ _id: interactionId, userId }));
    }

    if (clientId && mongoose.Types.ObjectId.isValid(clientId)) {
      ops.push(Client.deleteOne({ _id: clientId, userId }));
    }

    await Promise.all(ops);

    revalidatePath("/");
    revalidatePath("/clients");
    revalidatePath("/tasks");
    revalidatePath("/timeline");

    return { success: true };
  } catch (error) {
    console.error("Undo voice command error:", error?.message || "Unknown error");
    return { error: "Unable to undo right now" };
  }
}
