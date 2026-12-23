import connectDB from "@/lib/db";
import Client from "@/models/Client";
import Task from "@/models/Task";
import Interaction from "@/models/Interaction";
import Quotation from "@/models/Quotation";
import { getISTDateKey } from "@/lib/dates";
import { serializeTask } from "@/lib/services/tasks";
import {
  isTaskOverdue,
  isReminderDue,
  isTaskDueToday,
  getISTDateKeyWithOffset,
} from "@/lib/tasks-utils";

export async function getDashboardData(userId) {
  await connectDB();

  const now = new Date();
  const nowIso = now.toISOString();
  const nowMs = now.getTime();
  const todayIST = getISTDateKey(nowIso);
  const next7DaysIST = getISTDateKeyWithOffset(nowIso, 7);

  const [
    activeClientsCount,
    pendingTasksCount,
    completedTasksCount,
    openTaskDocs,
    recentInteractionDocs,
    recentQuotationDocs,
  ] = await Promise.all([
    Client.countDocuments({ userId, status: "active" }),
    Task.countDocuments({ userId, status: "pending" }),
    Task.countDocuments({ userId, status: "completed" }),
    Task.find({ userId, status: { $ne: "completed" } })
      .populate("clientId", "name company")
      .sort({ dueDate: 1, createdAt: -1 })
      .lean(),
    Interaction.find({ userId })
      .populate("clientId", "name")
      .sort({ occurredAt: -1, createdAt: -1 })
      .limit(8)
      .lean(),
    Quotation.find({ userId })
      .populate("clientId", "name")
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
  ]);

  const openTasks = openTaskDocs.map(serializeTask);

  const todaysTasks = [];
  const overdueTasks = [];
  const dueReminders = [];
  const upcomingFollowUps = [];

  for (const task of openTasks) {
    if (isTaskDueToday(task, todayIST)) {
      todaysTasks.push(task);
    }

    if (isTaskOverdue(task, nowMs)) {
      overdueTasks.push(task);
    }

    if (isReminderDue(task, nowMs)) {
      dueReminders.push(task);
    }

    if (task.type === "follow_up" && task.dueDate) {
      const dueKey = getISTDateKey(task.dueDate);
      if (dueKey > todayIST && dueKey <= next7DaysIST) {
        upcomingFollowUps.push(task);
      }
    }
  }

  const normalizedInteractions = recentInteractionDocs.map((doc) => ({
    id: `interaction-${doc._id.toString()}`,
    kind: "interaction",
    subType: doc.type,
    title: doc.title || "",
    amount: null,
    status: null,
    occurredAt: doc.occurredAt
      ? new Date(doc.occurredAt).toISOString()
      : new Date(doc.createdAt).toISOString(),
    clientId: doc.clientId?._id ? doc.clientId._id.toString() : null,
    clientName: doc.clientId?.name || "Unknown client",
  }));

  const normalizedQuotations = recentQuotationDocs.map((doc) => ({
    id: `quotation-${doc._id.toString()}`,
    kind: "quotation",
    subType: "quotation",
    title: doc.title || "",
    amount: Number(doc.amount) || 0,
    status: doc.status || "draft",
    occurredAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
    clientId: doc.clientId?._id ? doc.clientId._id.toString() : null,
    clientName: doc.clientId?.name || "Unknown client",
  }));

  const recentActivities = [...normalizedInteractions, ...normalizedQuotations]
    .sort((a, b) => {
      const tA = a.occurredAt ? new Date(a.occurredAt).getTime() : 0;
      const tB = b.occurredAt ? new Date(b.occurredAt).getTime() : 0;
      return tB - tA;
    })
    .slice(0, 8);

  return {
    nowIso,
    stats: {
      activeClients: activeClientsCount,
      todaysTasks: todaysTasks.length,
      pendingTasks: pendingTasksCount,
      completedTasks: completedTasksCount,
      overdueTasks: overdueTasks.length,
    },
    todaysTasks,
    overdueTasks,
    upcomingFollowUps,
    dueReminders,
    recentActivities,
  };
}
