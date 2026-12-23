import mongoose from "mongoose";

export const QUOTATION_STATUSES = ["draft", "sent", "accepted", "rejected"];

const QuotationSchema = new mongoose.Schema(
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
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
    },
    amount: {
      type: Number,
      required: [true, "Amount is required"],
      min: [0, "Amount cannot be negative"],
    },
    status: {
      type: String,
      enum: QUOTATION_STATUSES,
      default: "draft",
    },
    sentAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

QuotationSchema.index({ userId: 1, clientId: 1, createdAt: -1 });

const Quotation =
  mongoose.models.Quotation || mongoose.model("Quotation", QuotationSchema);

export default Quotation;
