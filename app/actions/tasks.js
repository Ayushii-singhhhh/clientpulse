"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUserId } from "@/lib/auth";
import {
  createTask,
  updateTask,
  updateTaskStatus,
  deleteTask,
} from "@/lib/services/tasks";

export async function createTaskAction(input) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  try {
    const result = await createTask({
      userId,
      ...input,
      source: "manual",
    });

    if (result.error) {
      return { error: result.error };
    }

    revalidatePath("/tasks");
    if (result.task.clientId) {
      revalidatePath(`/clients/${result.task.clientId}`);
    }
    return { success: true, task: result.task };
  } catch (error) {
    console.error("Create task error:", error?.message || "Unknown error");
    return { error: "Unable to create task right now" };
  }
}

export async function updateTaskAction(taskId, input) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  try {
    const result = await updateTask(userId, taskId, input);

    if (result.error) {
      return { error: result.error };
    }

    revalidatePath("/tasks");
    if (result.task.clientId) {
      revalidatePath(`/clients/${result.task.clientId}`);
    }
    if (
      result.previousClientId &&
      result.previousClientId !== result.task.clientId
    ) {
      revalidatePath(`/clients/${result.previousClientId}`);
    }

    return { success: true, task: result.task };
  } catch (error) {
    console.error("Update task error:", error?.message || "Unknown error");
    return { error: "Unable to update task right now" };
  }
}

export async function updateTaskStatusAction(taskId, status) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  try {
    const result = await updateTaskStatus(userId, taskId, status);

    if (result.error) {
      return { error: result.error };
    }

    revalidatePath("/tasks");
    if (result.task.clientId) {
      revalidatePath(`/clients/${result.task.clientId}`);
    }
    return { success: true, task: result.task };
  } catch (error) {
    console.error("Update task status error:", error?.message || "Unknown error");
    return { error: "Unable to update task status right now" };
  }
}

export async function deleteTaskAction(taskId) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  try {
    const result = await deleteTask(userId, taskId);

    if (result.error) {
      return { error: result.error };
    }

    revalidatePath("/tasks");
    if (result.clientId) {
      revalidatePath(`/clients/${result.clientId}`);
    }
    return { success: true };
  } catch (error) {
    console.error("Delete task error:", error?.message || "Unknown error");
    return { error: "Unable to delete task right now" };
  }
}
