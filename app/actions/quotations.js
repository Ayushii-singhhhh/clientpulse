"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUserId } from "@/lib/auth";
import {
  createQuotation,
  updateQuotation,
  updateQuotationStatus,
  deleteQuotation,
} from "@/lib/services/quotations";

export async function createQuotationAction(input) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  try {
    const result = await createQuotation({ userId, ...input });

    if (result.error) {
      return { error: result.error };
    }

    revalidatePath(`/clients/${result.quotation.clientId}`);
    return { success: true, quotation: result.quotation };
  } catch (error) {
    console.error("Create quotation error:", error?.message || "Unknown error");
    return { error: "Unable to save quotation right now" };
  }
}

export async function updateQuotationAction(quotationId, input) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  try {
    const result = await updateQuotation(userId, quotationId, input);

    if (result.error) {
      return { error: result.error };
    }

    revalidatePath(`/clients/${result.quotation.clientId}`);
    return { success: true, quotation: result.quotation };
  } catch (error) {
    console.error("Update quotation error:", error?.message || "Unknown error");
    return { error: "Unable to update quotation right now" };
  }
}

export async function updateQuotationStatusAction(quotationId, status) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  try {
    const result = await updateQuotationStatus(userId, quotationId, status);

    if (result.error) {
      return { error: result.error };
    }

    revalidatePath(`/clients/${result.quotation.clientId}`);
    return { success: true, quotation: result.quotation };
  } catch (error) {
    console.error(
      "Update quotation status error:",
      error?.message || "Unknown error"
    );
    return { error: "Unable to update quotation status right now" };
  }
}

export async function deleteQuotationAction(quotationId) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  try {
    const result = await deleteQuotation(userId, quotationId);

    if (result.error) {
      return { error: result.error };
    }

    revalidatePath(`/clients/${result.clientId}`);
    return { success: true };
  } catch (error) {
    console.error("Delete quotation error:", error?.message || "Unknown error");
    return { error: "Unable to delete quotation right now" };
  }
}
