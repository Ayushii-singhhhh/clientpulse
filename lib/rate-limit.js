import connectDB from "@/lib/db";
import RateLimit from "@/models/RateLimit";

/**
 * MongoDB-backed fixed-window rate limiter suitable for serverless environments.
 */
export async function checkRateLimit({ key, limit, windowMs }) {
  await connectDB();
  const now = new Date();

  await RateLimit.deleteOne({ key, resetAt: { $lte: now } });

  const doc = await RateLimit.findOneAndUpdate(
    { key },
    {
      $inc: { count: 1 },
      $setOnInsert: { resetAt: new Date(now.getTime() + windowMs) },
    },
    { upsert: true, new: true }
  ).lean();

  if (doc.count > limit) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((new Date(doc.resetAt).getTime() - now.getTime()) / 1000)
    );
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true };
}
