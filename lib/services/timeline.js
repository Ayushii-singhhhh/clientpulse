import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Interaction from "@/models/Interaction";
import Quotation from "@/models/Quotation";
import Task from "@/models/Task";
import {
  getISTDateKey,
  parseISTInputToUTC,
  parseISTEndOfDayToUTC,
} from "@/lib/dates";

export const TIMELINE_EVENT_TYPES = [
  "interaction",
  "quotation",
  "task_created",
  "task_completed",
  "task_due",
];

export async function getTimelineEvents(
  userId,
  { fromDate, toDate, clientId = "", type = "" } = {}
) {
  await connectDB();

  const todayIST = getISTDateKey(new Date().toISOString());
  const safeFrom =
    fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate) ? fromDate : todayIST;
  const safeTo =
    toDate && /^\d{4}-\d{2}-\d{2}$/.test(toDate) ? toDate : safeFrom;

  const rangeStart =
    safeFrom <= safeTo
      ? parseISTInputToUTC(safeFrom)
      : parseISTInputToUTC(safeTo);
  const rangeEnd =
    safeFrom <= safeTo
      ? parseISTEndOfDayToUTC(safeTo)
      : parseISTEndOfDayToUTC(safeFrom);

  const validClientId =
    clientId && mongoose.Types.ObjectId.isValid(clientId) ? clientId : null;

  const baseFilter = { userId };
  if (validClientId) {
    baseFilter.clientId = validClientId;
  }

  const shouldFetchInteractions = !type || type === "interaction";
  const shouldFetchQuotations = !type || type === "quotation";
  const shouldFetchTasksCreated = !type || type === "task_created";
  const shouldFetchTasksCompleted = !type || type === "task_completed";
  const shouldFetchTasksDue = !type || type === "task_due";

  const [
    interactions,
    quotations,
    tasksCreated,
    tasksCompleted,
    tasksDue,
  ] = await Promise.all([
    shouldFetchInteractions
      ? Interaction.find({
          ...baseFilter,
          occurredAt: { $gte: rangeStart, $lte: rangeEnd },
        })
          .populate("clientId", "name")
          .lean()
      : [],
    shouldFetchQuotations
      ? Quotation.find({
          ...baseFilter,
          $or: [
            { createdAt: { $gte: rangeStart, $lte: rangeEnd } },
            { sentAt: { $gte: rangeStart, $lte: rangeEnd } },
          ],
        })
          .populate("clientId", "name")
          .lean()
      : [],
    shouldFetchTasksCreated
      ? Task.find({
          ...baseFilter,
          createdAt: { $gte: rangeStart, $lte: rangeEnd },
        })
          .populate("clientId", "name")
          .lean()
      : [],
    shouldFetchTasksCompleted
      ? Task.find({
          ...baseFilter,
          completedAt: { $gte: rangeStart, $lte: rangeEnd },
        })
          .populate("clientId", "name")
          .lean()
      : [],
    shouldFetchTasksDue
      ? Task.find({
          ...baseFilter,
          dueDate: { $gte: rangeStart, $lte: rangeEnd },
        })
          .populate("clientId", "name")
          .lean()
      : [],
  ]);

  const events = [];

  for (const doc of interactions) {
    events.push({
      id: `int-${doc._id.toString()}`,
      eventType: "interaction",
      subLabel: doc.type,
      title: doc.title || "",
      details: doc.details || "",
      timestamp: new Date(doc.occurredAt || doc.createdAt).toISOString(),
      clientId: doc.clientId?._id ? doc.clientId._id.toString() : null,
      clientName: doc.clientId?.name || null,
      href: doc.clientId?._id
        ? `/clients/${doc.clientId._id.toString()}?tab=history`
        : null,
    });
  }

  for (const doc of quotations) {
    const sentInRange =
      doc.sentAt &&
      new Date(doc.sentAt) >= rangeStart &&
      new Date(doc.sentAt) <= rangeEnd;
    const timestamp = sentInRange
      ? new Date(doc.sentAt).toISOString()
      : new Date(doc.createdAt).toISOString();

    events.push({
      id: `quo-${doc._id.toString()}`,
      eventType: "quotation",
      subLabel: sentInRange ? "sent" : doc.status || "draft",
      title: doc.title || "",
      amount: Number(doc.amount) || 0,
      timestamp,
      clientId: doc.clientId?._id ? doc.clientId._id.toString() : null,
      clientName: doc.clientId?.name || null,
      href: doc.clientId?._id
        ? `/clients/${doc.clientId._id.toString()}?tab=quotations`
        : null,
    });
  }

  for (const doc of tasksCreated) {
    events.push({
      id: `tc-${doc._id.toString()}`,
      eventType: "task_created",
      subLabel: "Task created",
      title: doc.title || "",
      timestamp: new Date(doc.createdAt).toISOString(),
      clientId: doc.clientId?._id ? doc.clientId._id.toString() : null,
      clientName: doc.clientId?.name || null,
      href: doc.clientId?._id
        ? `/clients/${doc.clientId._id.toString()}?tab=tasks`
        : "/tasks",
    });
  }

  for (const doc of tasksCompleted) {
    events.push({
      id: `tcomp-${doc._id.toString()}`,
      eventType: "task_completed",
      subLabel: "Task completed",
      title: doc.title || "",
      timestamp: new Date(doc.completedAt).toISOString(),
      clientId: doc.clientId?._id ? doc.clientId._id.toString() : null,
      clientName: doc.clientId?.name || null,
      href: doc.clientId?._id
        ? `/clients/${doc.clientId._id.toString()}?tab=tasks`
        : "/tasks?tab=completed",
    });
  }

  for (const doc of tasksDue) {
    events.push({
      id: `tdue-${doc._id.toString()}`,
      eventType: "task_due",
      subLabel: "Task due",
      title: doc.title || "",
      timestamp: new Date(doc.dueDate).toISOString(),
      clientId: doc.clientId?._id ? doc.clientId._id.toString() : null,
      clientName: doc.clientId?.name || null,
      href: doc.clientId?._id
        ? `/clients/${doc.clientId._id.toString()}?tab=tasks`
        : "/tasks",
    });
  }

  events.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return {
    fromDate: safeFrom,
    toDate: safeTo,
    events,
  };
}
