import mongoose from "mongoose";

export const INTERACTION_TYPES = [
  "call",
  "meeting",
  "message",
  "note",
  "requirement",
  "update",
];

export const INTERACTION_SOURCES = ["manual", "voice"];

const InteractionSchema = new mongoose.Schema(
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
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: INTERACTION_TYPES,
      required: true,
    },
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
    },
    details: {
      type: String,
      trim: true,
      default: "",
    },
    requirements: {
      type: [String],
      default: [],
    },
    occurredAt: {
      type: Date,
      default: Date.now,
    },
    source: {
      type: String,
      enum: INTERACTION_SOURCES,
      default: "manual",
    },
  },
  {
    timestamps: true,
  }
);

InteractionSchema.index({ userId: 1, clientId: 1, occurredAt: -1 });

const Interaction =
  mongoose.models.Interaction ||
  mongoose.model("Interaction", InteractionSchema);

export default Interaction;
