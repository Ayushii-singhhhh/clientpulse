import mongoose from "mongoose";

export const TASK_TYPES = ["task", "follow_up", "commitment"];
export const TASK_STATUSES = ["pending", "in_progress", "completed"];
export const TASK_PRIORITIES = ["low", "medium", "high"];
export const TASK_SOURCES = ["manual", "voice"];

const TaskSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
      default: null,
      index: true,
    },
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    type: {
      type: String,
      enum: TASK_TYPES,
      default: "task",
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: "pending",
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: "medium",
    },
    dueDate: {
      type: Date,
      default: null,
    },
    reminderAt: {
      type: Date,
      default: null,
    },
    reminderNotifiedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    source: {
      type: String,
      enum: TASK_SOURCES,
      default: "manual",
    },
  },
  {
    timestamps: true,
  }
);

TaskSchema.index({ userId: 1, dueDate: 1 });
TaskSchema.index({ userId: 1, clientId: 1, status: 1 });

if (
  mongoose.models.Task &&
  !mongoose.models.Task.schema.path("reminderNotifiedAt")
) {
  mongoose.deleteModel("Task");
}

const Task = mongoose.models.Task || mongoose.model("Task", TaskSchema);

export default Task;
