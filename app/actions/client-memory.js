"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUserId } from "@/lib/auth";
import { generateClientMemorySummary } from "@/lib/services/client-memory";
import { checkRateLimit } from "@/lib/rate-limit";

export async function generateClientSummaryAction(clientId) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  const rate = await checkRateLimit({
    key: `ai-memory:${userId}`,
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });
  if (!rate.allowed) {
    return {
      error: "Too many AI summary requests. Please wait a moment and try again.",
    };
  }

  try {
    const result = await generateClientMemorySummary(userId, clientId);
    if (result.error) {
      return { error: result.error };
    }

    revalidatePath(`/clients/${clientId}`, "page");
    revalidatePath("/clients");
    return { success: true, aiSummary: result.aiSummary };
  } catch (error) {
    console.error(
      "Generate client summary error:",
      error?.message || "Unknown error"
    );
    return { error: "Unable to generate AI summary right now." };
  }
}
