import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Client from "@/models/Client";
import Interaction from "@/models/Interaction";
import { interactionSchema } from "@/lib/validations/interaction";

export function serializeInteraction(doc) {
  return {
    id: doc._id.toString(),
    clientId: doc.clientId.toString(),
    type: doc.type,
    title: doc.title || "",
    details: doc.details || "",
    requirements: Array.isArray(doc.requirements) ? doc.requirements : [],
    occurredAt: doc.occurredAt ? new Date(doc.occurredAt).toISOString() : null,
    source: doc.source || "manual",
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
  };
}

export async function verifyClientOwnership(userId, clientId) {
  if (!userId || !clientId || !mongoose.Types.ObjectId.isValid(clientId)) {
    return false;
  }

  await connectDB();
  const client = await Client.findOne({ _id: clientId, userId })
    .select("_id")
    .lean();

  return Boolean(client);
}

/**
 * Reusable interaction creation service (used by Server Actions and Voice module).
 */
export async function createInteraction({ userId, ...input }) {
  if (!userId) {
    return { error: "Unauthorized" };
  }

  const parsed = interactionSchema.safeParse(input);
  if (!parsed.success) {
    console.error(
      "Interaction validation failed:",
      parsed.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      }))
    );
    const firstIssue = parsed.error.issues[0];
    const path = firstIssue?.path?.join(".");
    const msg = firstIssue?.message || "Invalid interaction data";
    return { error: path ? `${path}: ${msg}` : msg };
  }

  const { clientId, type, title, details, requirements, occurredAt, source } =
    parsed.data;

  const ownsClient = await verifyClientOwnership(userId, clientId);
  if (!ownsClient) {
    return { error: "Client not found" };
  }

  await connectDB();
  const created = await Interaction.create({
    userId,
    clientId,
    type,
    title,
    details,
    requirements,
    occurredAt,
    source,
  });

  return { interaction: serializeInteraction(created) };
}

export async function listClientInteractions(userId, clientId) {
  const ownsClient = await verifyClientOwnership(userId, clientId);
  if (!ownsClient) {
    return [];
  }

  await connectDB();
  const docs = await Interaction.find({ userId, clientId })
    .sort({ occurredAt: -1, createdAt: -1 })
    .lean();

  return docs.map(serializeInteraction);
}

export async function updateInteraction(userId, interactionId, input) {
  if (!userId) {
    return { error: "Unauthorized" };
  }

  if (!interactionId || !mongoose.Types.ObjectId.isValid(interactionId)) {
    return { error: "Interaction not found" };
  }

  const parsed = interactionSchema.safeParse(input);
  if (!parsed.success) {
    console.error(
      "Interaction validation failed:",
      parsed.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      }))
    );
    const firstIssue = parsed.error.issues[0];
    const path = firstIssue?.path?.join(".");
    const msg = firstIssue?.message || "Invalid interaction data";
    return { error: path ? `${path}: ${msg}` : msg };
  }

  const { clientId, type, title, details, requirements, occurredAt } =
    parsed.data;

  const ownsClient = await verifyClientOwnership(userId, clientId);
  if (!ownsClient) {
    return { error: "Client not found" };
  }

  await connectDB();
  const updated = await Interaction.findOneAndUpdate(
    { _id: interactionId, userId, clientId },
    {
      $set: {
        type,
        title,
        details,
        requirements,
        occurredAt,
      },
    },
    { new: true }
  ).lean();

  if (!updated) {
    return { error: "Interaction not found" };
  }

  return { interaction: serializeInteraction(updated) };
}

export async function deleteInteraction(userId, interactionId) {
  if (!userId) {
    return { error: "Unauthorized" };
  }

  if (!interactionId || !mongoose.Types.ObjectId.isValid(interactionId)) {
    return { error: "Interaction not found" };
  }

  await connectDB();
  const deleted = await Interaction.findOneAndDelete({
    _id: interactionId,
    userId,
  }).lean();

  if (!deleted) {
    return { error: "Interaction not found" };
  }

  return { clientId: deleted.clientId.toString() };
}
