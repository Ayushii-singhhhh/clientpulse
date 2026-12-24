import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: [true, "Password hash is required"],
    },
    lastDailySummaryDate: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

if (
  mongoose.models.User &&
  !mongoose.models.User.schema.path("lastDailySummaryDate")
) {
  mongoose.deleteModel("User");
}

const User = mongoose.models.User || mongoose.model("User", UserSchema);

export default User;
