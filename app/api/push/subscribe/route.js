import { connection } from "next/server";
import connectDB from "@/lib/db";
import { getCurrentUserId } from "@/lib/auth";
import PushSubscription from "@/models/PushSubscription";
import {
  pushSubscriptionSchema,
  pushUnsubscribeSchema,
} from "@/lib/validations/push";

export async function GET() {
  await connection();
  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  const subscribedCount = await PushSubscription.countDocuments({ userId });

  return Response.json({
    vapidConfigured: Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY),
    subscribedCount,
  });
}

export async function POST(request) {
  await connection();
  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = pushSubscriptionSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return Response.json(
      { error: first?.message || "Invalid push subscription" },
      { status: 400 }
    );
  }

  try {
    await connectDB();
    const { endpoint, keys } = parsed.data;
    const userAgent = request.headers.get("user-agent") || "";

    await PushSubscription.findOneAndUpdate(
      { endpoint },
      {
        $set: {
          userId,
          endpoint,
          keys,
          userAgent: userAgent.slice(0, 300),
        },
      },
      { upsert: true, new: true }
    );

    return Response.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error("Save push subscription error:", error?.message || "Unknown");
    return Response.json(
      { error: "Unable to save notification subscription" },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  await connection();
  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = pushUnsubscribeSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid endpoint" }, { status: 400 });
  }

  try {
    await connectDB();
    await PushSubscription.deleteOne({
      userId,
      endpoint: parsed.data.endpoint,
    });
    return Response.json({ success: true });
  } catch (error) {
    console.error(
      "Delete push subscription error:",
      error?.message || "Unknown"
    );
    return Response.json(
      { error: "Unable to remove notification subscription" },
      { status: 500 }
    );
  }
}
