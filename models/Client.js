import mongoose from "mongoose";

const ClientSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, "Client name is required"],
      trim: true,
    },
    company: {
      type: String,
      trim: true,
      default: "",
    },
    phone: {
      type: String,
      trim: true,
      default: "",
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
    },
    address: {
      type: String,
      trim: true,
      default: "",
    },
    aliases: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ["lead", "active", "inactive"],
      default: "active",
    },
    projectStatus: {
      type: String,
      trim: true,
      default: "",
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
    aiSummary: {
      generatedAt: { type: Date, default: null },
      dataFingerprint: { type: String, default: "" },
      content: {
        previousDiscussions: { type: [String], default: [] },
        requirements: { type: [String], default: [] },
        lastQuotation: { type: String, default: "Not available" },
        pendingCommitments: { type: [String], default: [] },
        previousMeetings: { type: [String], default: [] },
        projectStatus: { type: String, default: "Not available" },
        nextRecommendedAction: { type: String, default: "Not available" },
      },
    },
  },
  {
    timestamps: true,
  }
);

ClientSchema.index({ userId: 1, createdAt: -1 });

// Recompile model in dev if hot reload cached an older schema without aiSummary
if (
  mongoose.models.Client &&
  !mongoose.models.Client.schema.path("aiSummary.generatedAt")
) {
  mongoose.deleteModel("Client");
}

const Client = mongoose.models.Client || mongoose.model("Client", ClientSchema);

export default Client;
