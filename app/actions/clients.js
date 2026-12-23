"use server";

import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import connectDB from "@/lib/db";
import { getCurrentUserId } from "@/lib/auth";
import Client from "@/models/Client";
import Interaction from "@/models/Interaction";
import Quotation from "@/models/Quotation";
import Task from "@/models/Task";
import { clientSchema } from "@/lib/validations/client";

export async function createClientAction(input) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  const parsed = clientSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return { error: firstIssue?.message || "Invalid client data" };
  }

  try {
    await connectDB();
    const created = await Client.create({
      ...parsed.data,
      userId,
    });

    revalidatePath("/clients");
    return {
      success: true,
      clientId: created._id.toString(),
    };
  } catch (error) {
    console.error("Create client error:", error?.message || "Unknown error");
    return { error: "Unable to create client right now" };
  }
}

export async function updateClientAction(id, input) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return { error: "Client not found" };
  }

  const parsed = clientSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return { error: firstIssue?.message || "Invalid client data" };
  }

  try {
    await connectDB();
    const updated = await Client.findOneAndUpdate(
      { _id: id, userId },
      { $set: parsed.data },
      { new: true }
    ).lean();

    if (!updated) {
      return { error: "Client not found" };
    }

    revalidatePath("/clients");
    revalidatePath(`/clients/${id}`);
    return { success: true };
  } catch (error) {
    console.error("Update client error:", error?.message || "Unknown error");
    return { error: "Unable to update client right now" };
  }
}

export async function deleteClientAction(id) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return { error: "Client not found" };
  }

  try {
    await connectDB();
    const deleted = await Client.findOneAndDelete({ _id: id, userId }).lean();

    if (!deleted) {
      return { error: "Client not found" };
    }

    await Promise.all([
      Interaction.deleteMany({ userId, clientId: id }),
      Quotation.deleteMany({ userId, clientId: id }),
      Task.deleteMany({ userId, clientId: id }),
    ]);

    revalidatePath("/clients");
    return { success: true };
  } catch (error) {
    console.error("Delete client error:", error?.message || "Unknown error");
    return { error: "Unable to delete client right now" };
  }
}
