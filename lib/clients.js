import mongoose from "mongoose";
import connectDB from "@/lib/db";
import { requireUserId } from "@/lib/auth";
import Client from "@/models/Client";
import { CLIENT_STATUSES, escapeRegex } from "@/lib/validations/client";

function serializeClient(doc) {
  return {
    id: doc._id.toString(),
    name: doc.name || "",
    company: doc.company || "",
    phone: doc.phone || "",
    email: doc.email || "",
    address: doc.address || "",
    aliases: Array.isArray(doc.aliases) ? doc.aliases : [],
    status: doc.status || "active",
    projectStatus: doc.projectStatus || "",
    notes: doc.notes || "",
    aiSummary: doc.aiSummary?.generatedAt
      ? {
          generatedAt: new Date(doc.aiSummary.generatedAt).toISOString(),
          dataFingerprint: doc.aiSummary.dataFingerprint || "",
          content: {
            previousDiscussions:
              doc.aiSummary.content?.previousDiscussions || [],
            requirements: doc.aiSummary.content?.requirements || [],
            lastQuotation:
              doc.aiSummary.content?.lastQuotation || "Not available",
            pendingCommitments:
              doc.aiSummary.content?.pendingCommitments || [],
            previousMeetings: doc.aiSummary.content?.previousMeetings || [],
            projectStatus:
              doc.aiSummary.content?.projectStatus || "Not available",
            nextRecommendedAction:
              doc.aiSummary.content?.nextRecommendedAction || "Not available",
          },
        }
      : null,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
  };
}

/**
 * Fetch paginated clients for the currently authenticated user.
 */
export async function getClients({
  query = "",
  status = "",
  page = 1,
  limit = 10,
} = {}) {
  const userId = await requireUserId();
  await connectDB();

  const filter = { userId };

  const normalizedStatus = typeof status === "string" ? status.trim() : "";
  if (CLIENT_STATUSES.includes(normalizedStatus)) {
    filter.status = normalizedStatus;
  }

  const normalizedQuery = typeof query === "string" ? query.trim() : "";
  if (normalizedQuery) {
    const regex = new RegExp(escapeRegex(normalizedQuery), "i");
    filter.$or = [
      { name: regex },
      { company: regex },
      { phone: regex },
      { aliases: regex },
    ];
  }

  const pageSize = Math.max(1, Math.min(50, Number(limit) || 10));
  const requestedPage = Math.max(1, Number(page) || 1);

  const total = await Client.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);

  const docs = await Client.find(filter)
    .sort({ createdAt: -1 })
    .skip((currentPage - 1) * pageSize)
    .limit(pageSize)
    .lean();

  return {
    clients: docs.map(serializeClient),
    pagination: {
      total,
      page: currentPage,
      limit: pageSize,
      totalPages,
    },
  };
}

/**
 * Fetch a single client by id scoped to the currently authenticated user.
 * Returns null if the id is invalid or does not belong to the user.
 */
export async function getClientById(id) {
  const userId = await requireUserId();

  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return null;
  }

  await connectDB();
  const doc = await Client.findOne({ _id: id, userId }).lean();

  if (!doc) {
    return null;
  }

  return serializeClient(doc);
}
