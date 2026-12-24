import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Task from "@/models/Task";
import Client from "@/models/Client";
import { verifyClientOwnership } from "@/lib/services/interactions";
import { taskSchema, taskStatusSchema } from "@/lib/validations/task";

export function serializeTask(doc) {
  const populatedClient =
    doc.clientId && typeof doc.clientId === "object" && doc.clientId._id
      ? {
          id: doc.clientId._id.toString(),
          name: doc.clientId.name || "",
          company: doc.clientId.company || "",
        }
      : null;

  const clientId = populatedClient
    ? populatedClient.id
    : doc.clientId
    ? doc.clientId.toString()
    : null;

  return {
    id: doc._id.toString(),
    clientId,
    client: populatedClient,
    title: doc.title || "",
    description: doc.description || "",
    type: doc.type || "task",
    status: doc.status || "pending",
    priority: doc.priority || "medium",
    dueDate: doc.dueDate ? new Date(doc.dueDate).toISOString() : null,
    reminderAt: doc.reminderAt ? new Date(doc.reminderAt).toISOString() : null,
    completedAt: doc.completedAt ? new Date(doc.completedAt).toISOString() : null,
    source: doc.source || "manual",
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
  };
}

/**
 * Reusable task creation service (used by Server Actions and Voice module).
 */
export async function createTask({ userId, ...input }) {
  if (!userId) {
    return { error: "Unauthorized" };
  }

  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) {
    console.error(
      "Task validation failed:",
      parsed.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      }))
    );
    const firstIssue = parsed.error.issues[0];
    const path = firstIssue?.path?.join(".");
    const msg = firstIssue?.message || "Invalid task data";
    return { error: path ? `${path}: ${msg}` : msg };
  }

  const {
    clientId,
    title,
    description,
    type,
    status,
    priority,
    dueDate,
    reminderAt,
    source,
  } = parsed.data;

  if (clientId) {
    const ownsClient = await verifyClientOwnership(userId, clientId);
    if (!ownsClient) {
      return { error: "Client not found" };
    }
  }

  await connectDB();
  const created = await Task.create({
    userId,
    clientId,
    title,
    description,
    type,
    status,
    priority,
    dueDate,
    reminderAt,
    completedAt: status === "completed" ? new Date() : null,
    source,
  });

  const populated = await Task.findOne({ _id: created._id, userId })
    .populate("clientId", "name company")
    .lean();

  return { task: serializeTask(populated) };
}

export async function listTasks(userId, { clientId = null } = {}) {
  if (!userId) return [];

  await connectDB();
  const filter = { userId };

  if (clientId) {
    const ownsClient = await verifyClientOwnership(userId, clientId);
    if (!ownsClient) return [];
    filter.clientId = clientId;
  }

  const docs = await Task.find(filter)
    .populate("clientId", "name company")
    .sort({ dueDate: 1, createdAt: -1 })
    .lean();

  return docs.map(serializeTask);
}

export async function listClientOptions(userId) {
  if (!userId) return [];
  await connectDB();
  const docs = await Client.find({ userId })
    .select("name company")
    .sort({ name: 1 })
    .lean();

  return docs.map((c) => ({
    id: c._id.toString(),
    name: c.name || "",
    company: c.company || "",
  }));
}

export async function updateTask(userId, taskId, input) {
  if (!userId) {
    return { error: "Unauthorized" };
  }

  if (!taskId || !mongoose.Types.ObjectId.isValid(taskId)) {
    return { error: "Task not found" };
  }

  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) {
    console.error(
      "Task validation failed:",
      parsed.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      }))
    );
    const firstIssue = parsed.error.issues[0];
    const path = firstIssue?.path?.join(".");
    const msg = firstIssue?.message || "Invalid task data";
    return { error: path ? `${path}: ${msg}` : msg };
  }

  const {
    clientId,
    title,
    description,
    type,
    status,
    priority,
    dueDate,
    reminderAt,
  } = parsed.data;

  if (clientId) {
    const ownsClient = await verifyClientOwnership(userId, clientId);
    if (!ownsClient) {
      return { error: "Client not found" };
    }
  }

  await connectDB();
  const existing = await Task.findOne({ _id: taskId, userId }).lean();
  if (!existing) {
    return { error: "Task not found" };
  }

  const completedAt =
    status === "completed" ? existing.completedAt || new Date() : null;

  const prevReminderMs = existing.reminderAt
    ? new Date(existing.reminderAt).getTime()
    : null;
  const nextReminderMs = reminderAt ? reminderAt.getTime() : null;
  const reminderChanged = prevReminderMs !== nextReminderMs;

  const updateFields = {
    clientId,
    title,
    description,
    type,
    status,
    priority,
    dueDate,
    reminderAt,
    completedAt,
  };

  if (reminderChanged) {
    updateFields.reminderNotifiedAt = null;
  }

  const updated = await Task.findOneAndUpdate(
    { _id: taskId, userId },
    { $set: updateFields },
    { new: true }
  )
    .populate("clientId", "name company")
    .lean();

  return {
    task: serializeTask(updated),
    previousClientId: existing.clientId ? existing.clientId.toString() : null,
  };
}

export async function updateTaskStatus(userId, taskId, status) {
  if (!userId) {
    return { error: "Unauthorized" };
  }

  if (!taskId || !mongoose.Types.ObjectId.isValid(taskId)) {
    return { error: "Task not found" };
  }

  const parsed = taskStatusSchema.safeParse({ status });
  if (!parsed.success) {
    return { error: "Invalid task status" };
  }

  await connectDB();
  const existing = await Task.findOne({ _id: taskId, userId }).lean();
  if (!existing) {
    return { error: "Task not found" };
  }

  const nextStatus = parsed.data.status;
  const completedAt =
    nextStatus === "completed" ? existing.completedAt || new Date() : null;

  const updated = await Task.findOneAndUpdate(
    { _id: taskId, userId },
    { $set: { status: nextStatus, completedAt } },
    { new: true }
  )
    .populate("clientId", "name company")
    .lean();

  return { task: serializeTask(updated) };
}

export async function deleteTask(userId, taskId) {
  if (!userId) {
    return { error: "Unauthorized" };
  }

  if (!taskId || !mongoose.Types.ObjectId.isValid(taskId)) {
    return { error: "Task not found" };
  }

  await connectDB();
  const deleted = await Task.findOneAndDelete({ _id: taskId, userId }).lean();

  if (!deleted) {
    return { error: "Task not found" };
  }

  return {
    clientId: deleted.clientId ? deleted.clientId.toString() : null,
  };
}
