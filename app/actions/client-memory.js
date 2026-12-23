"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUserId } from "@/lib/auth";
import { generateClientMemorySummary } from "@/lib/services/client-memory";

export async function generateClientSummaryAction(clientId) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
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
