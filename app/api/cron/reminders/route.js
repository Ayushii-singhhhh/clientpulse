import crypto from "node:crypto";
import { setVapidDetails, sendNotification } from "web-push";
import { connection } from "next/server";
import connectDB from "@/lib/db";
import Task from "@/models/Task";
import User from "@/models/User";
import PushSubscription from "@/models/PushSubscription";
import { getISTDateKey, IST_TIMEZONE, formatISTDateTime } from "@/lib/dates";

export const maxDuration = 60;

function isAuthorizedCron(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return { configured: false, ok: false };

  const authHeader = request.headers.get("authorization") || "";
  const expected = `Bearer ${secret}`;

  const bufA = Buffer.from(authHeader);
  const bufB = Buffer.from(expected);
  if (bufA.length !== bufB.length) {
    return { configured: true, ok: false };
  }

  return {
    configured: true,
    ok: crypto.timingSafeEqual(bufA, bufB),
  };
}

function getISTHour(date) {
  const hourStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    hour12: false,
  }).format(date);
  const parsed = Number(hourStr);
  return parsed === 24 ? 0 : parsed;
}

async function sendToSubscriptions(subs, payload) {
  let sentCount = 0;
  let expiredCount = 0;
  const serialized = JSON.stringify(payload);

  for (const sub of subs) {
    try {
      await sendNotification(
        {
          endpoint: sub.endpoint,
          keys: sub.keys,
        },
        serialized
      );
      sentCount += 1;
    } catch (error) {
      if (error?.statusCode === 404 || error?.statusCode === 410) {
        expiredCount += 1;
        await PushSubscription.deleteOne({ _id: sub._id });
      } else {
        console.error(
          "Web push send error:",
          error?.statusCode || error?.message || "Unknown"
        );
      }
    }
  }

  return { sentCount, expiredCount };
}

async function runRemindersCron(request) {
  await connection();

  const auth = isAuthorizedCron(request);
  if (!auth.configured) {
    return Response.json(
      { error: "CRON_SECRET is not configured" },
      { status: 503 }
    );
  }
  if (!auth.ok) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;

  if (!publicKey || !privateKey || !subject) {
    return Response.json(
      { error: "VAPID environment variables are not configured" },
      { status: 503 }
    );
  }

  setVapidDetails(subject, publicKey, privateKey);

  await connectDB();

  const now = new Date();
  const cutoff24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const todayIST = getISTDateKey(now.toISOString());
  const istHour = getISTHour(now);

  let taskRemindersSent = 0;
  let dailySummariesSent = 0;
  let expiredSubscriptionsDeleted = 0;

  // 1. Per-task reminders due within the last 24 hours and not yet notified
  const dueTasks = await Task.find({
    status: { $ne: "completed" },
    reminderNotifiedAt: null,
    reminderAt: { $ne: null, $gte: cutoff24h, $lte: now },
  }).lean();

  const subsByUser = new Map();
  async function getUserSubs(userIdStr) {
    if (!subsByUser.has(userIdStr)) {
      const subs = await PushSubscription.find({ userId: userIdStr }).lean();
      subsByUser.set(userIdStr, subs);
    }
    return subsByUser.get(userIdStr);
  }

  for (const task of dueTasks) {
    const claimed = await Task.findOneAndUpdate(
      { _id: task._id, reminderNotifiedAt: null },
      { $set: { reminderNotifiedAt: now } },
      { new: true }
    ).lean();

    if (!claimed) continue;

    const userIdStr = task.userId.toString();
    const subs = await getUserSubs(userIdStr);
    if (subs.length === 0) continue;

    const res = await sendToSubscriptions(subs, {
      title: `Reminder: ${task.title}`,
      body: `Scheduled for ${formatISTDateTime(task.reminderAt)} (IST)`,
      url: "/tasks",
    });

    taskRemindersSent += res.sentCount;
    expiredSubscriptionsDeleted += res.expiredCount;
  }

  // 2. Once-daily summary after 9:00 AM IST
  if (istHour >= 9) {
    const subscribedUserIds = await PushSubscription.distinct("userId");

    for (const userObjectId of subscribedUserIds) {
      const userIdStr = userObjectId.toString();
      const claimedUser = await User.findOneAndUpdate(
        { _id: userObjectId, lastDailySummaryDate: { $ne: todayIST } },
        { $set: { lastDailySummaryDate: todayIST } },
        { new: true }
      ).lean();

      if (!claimedUser) continue;

      const [pendingCount, overdueCount, subs] = await Promise.all([
        Task.countDocuments({ userId: userObjectId, status: { $ne: "completed" } }),
        Task.countDocuments({
          userId: userObjectId,
          status: { $ne: "completed" },
          dueDate: { $ne: null, $lt: now },
        }),
        getUserSubs(userIdStr),
      ]);

      if ((pendingCount > 0 || overdueCount > 0) && subs.length > 0) {
        const res = await sendToSubscriptions(subs, {
          title: "ClientPulse Daily Summary",
          body: `${pendingCount} pending ${
            pendingCount === 1 ? "task" : "tasks"
          }, ${overdueCount} overdue.`,
          url: "/tasks",
        });

        dailySummariesSent += res.sentCount;
        expiredSubscriptionsDeleted += res.expiredCount;
      }
    }
  }

  return Response.json({
    ok: true,
    taskRemindersSent,
    dailySummariesSent,
    expiredSubscriptionsDeleted,
  });
}

export async function GET(request) {
  return runRemindersCron(request);
}

export async function POST(request) {
  return runRemindersCron(request);
}
