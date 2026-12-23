import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Quotation from "@/models/Quotation";
import { verifyClientOwnership } from "@/lib/services/interactions";
import {
  quotationSchema,
  quotationStatusSchema,
} from "@/lib/validations/quotation";

export function serializeQuotation(doc) {
  return {
    id: doc._id.toString(),
    clientId: doc.clientId.toString(),
    title: doc.title || "",
    amount: Number(doc.amount) || 0,
    status: doc.status || "draft",
    sentAt: doc.sentAt ? new Date(doc.sentAt).toISOString() : null,
    notes: doc.notes || "",
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
  };
}

/**
 * Reusable quotation creation service (used by Server Actions and Voice module).
 */
export async function createQuotation({ userId, ...input }) {
  if (!userId) {
    return { error: "Unauthorized" };
  }

  const parsed = quotationSchema.safeParse(input);
  if (!parsed.success) {
    console.error(
      "Quotation validation failed:",
      parsed.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      }))
    );
    const firstIssue = parsed.error.issues[0];
    const path = firstIssue?.path?.join(".");
    const msg = firstIssue?.message || "Invalid quotation data";
    return { error: path ? `${path}: ${msg}` : msg };
  }

  const { clientId, title, amount, status, sentAt, notes } = parsed.data;

  const ownsClient = await verifyClientOwnership(userId, clientId);
  if (!ownsClient) {
    return { error: "Client not found" };
  }

  const resolvedSentAt =
    sentAt || (status === "sent" ? new Date() : null);

  await connectDB();
  const created = await Quotation.create({
    userId,
    clientId,
    title,
    amount,
    status,
    sentAt: resolvedSentAt,
    notes,
  });

  return { quotation: serializeQuotation(created) };
}

export async function listClientQuotations(userId, clientId) {
  const ownsClient = await verifyClientOwnership(userId, clientId);
  if (!ownsClient) {
    return [];
  }

  await connectDB();
  const docs = await Quotation.find({ userId, clientId })
    .sort({ createdAt: -1 })
    .lean();

  return docs.map(serializeQuotation);
}

export async function updateQuotation(userId, quotationId, input) {
  if (!userId) {
    return { error: "Unauthorized" };
  }

  if (!quotationId || !mongoose.Types.ObjectId.isValid(quotationId)) {
    return { error: "Quotation not found" };
  }

  const parsed = quotationSchema.safeParse(input);
  if (!parsed.success) {
    console.error(
      "Quotation validation failed:",
      parsed.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      }))
    );
    const firstIssue = parsed.error.issues[0];
    const path = firstIssue?.path?.join(".");
    const msg = firstIssue?.message || "Invalid quotation data";
    return { error: path ? `${path}: ${msg}` : msg };
  }

  const { clientId, title, amount, status, sentAt, notes } = parsed.data;

  const ownsClient = await verifyClientOwnership(userId, clientId);
  if (!ownsClient) {
    return { error: "Client not found" };
  }

  const resolvedSentAt =
    sentAt || (status === "sent" ? new Date() : null);

  await connectDB();
  const updated = await Quotation.findOneAndUpdate(
    { _id: quotationId, userId, clientId },
    {
      $set: {
        title,
        amount,
        status,
        sentAt: resolvedSentAt,
        notes,
      },
    },
    { new: true }
  ).lean();

  if (!updated) {
    return { error: "Quotation not found" };
  }

  return { quotation: serializeQuotation(updated) };
}

export async function updateQuotationStatus(userId, quotationId, status) {
  if (!userId) {
    return { error: "Unauthorized" };
  }

  if (!quotationId || !mongoose.Types.ObjectId.isValid(quotationId)) {
    return { error: "Quotation not found" };
  }

  const parsed = quotationStatusSchema.safeParse({ status });
  if (!parsed.success) {
    return { error: "Invalid quotation status" };
  }

  await connectDB();
  const existing = await Quotation.findOne({ _id: quotationId, userId }).lean();
  if (!existing) {
    return { error: "Quotation not found" };
  }

  const ownsClient = await verifyClientOwnership(
    userId,
    existing.clientId.toString()
  );
  if (!ownsClient) {
    return { error: "Client not found" };
  }

  const nextStatus = parsed.data.status;
  const updateFields = { status: nextStatus };
  if (nextStatus === "sent" && !existing.sentAt) {
    updateFields.sentAt = new Date();
  }

  const updated = await Quotation.findOneAndUpdate(
    { _id: quotationId, userId },
    { $set: updateFields },
    { new: true }
  ).lean();

  return { quotation: serializeQuotation(updated) };
}

export async function deleteQuotation(userId, quotationId) {
  if (!userId) {
    return { error: "Unauthorized" };
  }

  if (!quotationId || !mongoose.Types.ObjectId.isValid(quotationId)) {
    return { error: "Quotation not found" };
  }

  await connectDB();
  const deleted = await Quotation.findOneAndDelete({
    _id: quotationId,
    userId,
  }).lean();

  if (!deleted) {
    return { error: "Quotation not found" };
  }

  return { clientId: deleted.clientId.toString() };
}
