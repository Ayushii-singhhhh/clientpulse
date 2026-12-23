import mongoose from "mongoose";
import { connection } from "next/server";
import { connectDB } from "@/lib/db";

export async function GET() {
  await connection();

  const timestamp = new Date().toISOString();

  if (!process.env.MONGODB_URI) {
    return Response.json(
      {
        ok: false,
        status: "unconfigured",
        database: {
          connected: false,
          state: "unconfigured",
          message: "MONGODB_URI is not configured",
        },
        timestamp,
      },
      { status: 503 }
    );
  }

  try {
    await connectDB();
    const isConnected = mongoose.connection.readyState === 1;

    if (isConnected && mongoose.connection.db) {
      await mongoose.connection.db.admin().ping();
    }

    return Response.json(
      {
        ok: isConnected,
        status: isConnected ? "ok" : "disconnected",
        database: {
          connected: isConnected,
          state: isConnected ? "connected" : "disconnected",
        },
        timestamp,
      },
      { status: isConnected ? 200 : 503 }
    );
  } catch (error) {
    console.error("Health check database connection error:", error.message);

    return Response.json(
      {
        ok: false,
        status: "error",
        database: {
          connected: false,
          state: "disconnected",
          message: "Failed to connect to database",
        },
        timestamp,
      },
      { status: 503 }
    );
  }
}
