import bcrypt from "bcryptjs";
import connectDB from "@/lib/db";
import User from "@/models/User";
import { registerSchema } from "@/lib/validations/auth";

export async function POST(request) {
  if (process.env.ALLOW_REGISTRATION !== "true") {
    return Response.json(
      { error: "Registration is currently disabled" },
      { status: 403 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return Response.json(
      { error: firstIssue?.message || "Invalid registration details" },
      { status: 400 }
    );
  }

  const { name, email, password } = parsed.data;

  try {
    await connectDB();

    const existingUser = await User.findOne({ email }).select("_id").lean();
    if (existingUser) {
      return Response.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const createdUser = await User.create({
      name,
      email,
      passwordHash,
    });

    return Response.json(
      {
        user: {
          id: createdUser._id.toString(),
          name: createdUser.name,
          email: createdUser.email,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error?.code === 11000) {
      return Response.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    console.error("User registration error:", error?.message || "Unknown error");
    return Response.json(
      { error: "Unable to create account right now" },
      { status: 500 }
    );
  }
}
