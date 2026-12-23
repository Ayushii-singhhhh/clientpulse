"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUserId } from "@/lib/auth";
import {
  createInteraction,
  updateInteraction,
  deleteInteraction,
} from "@/lib/services/interactions";

export async function createInteractionAction(input) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  try {
    const result = await createInteraction({
      userId,
      ...input,
      source: "manual",
    });

    if (result.error) {
      return { error: result.error };
    }

    revalidatePath(`/clients/${result.interaction.clientId}`);
    return { success: true, interaction: result.interaction };
  } catch (error) {
    console.error("Create interaction error:", error?.message || "Unknown error");
    return { error: "Unable to save interaction right now" };
  }
}

export async function updateInteractionAction(interactionId, input) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  try {
    const result = await updateInteraction(userId, interactionId, input);

    if (result.error) {
      return { error: result.error };
    }

    revalidatePath(`/clients/${result.interaction.clientId}`);
    return { success: true, interaction: result.interaction };
  } catch (error) {
    console.error("Update interaction error:", error?.message || "Unknown error");
    return { error: "Unable to update interaction right now" };
  }
}

export async function deleteInteractionAction(interactionId) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  try {
    const result = await deleteInteraction(userId, interactionId);

    if (result.error) {
      return { error: result.error };
    }

    revalidatePath(`/clients/${result.clientId}`);
    return { success: true };
  } catch (error) {
    console.error("Delete interaction error:", error?.message || "Unknown error");
    return { error: "Unable to delete interaction right now" };
  }
}
