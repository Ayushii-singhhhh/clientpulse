import { connection } from "next/server";
import { getCurrentUserId } from "@/lib/auth";
import { voiceTranscriptRequestSchema } from "@/lib/validations/voice";
import {
  parseVoiceCommandWithAI,
  matchClientsForUser,
} from "@/lib/services/voice";
import { checkRateLimit } from "@/lib/rate-limit";

export const maxDuration = 60;

export async function POST(request) {
  await connection();

  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rate = await checkRateLimit({
    key: `ai-voice:${userId}`,
    limit: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (!rate.allowed) {
    return Response.json(
      { error: "Too many AI parse requests. Please wait a moment and try again." },
      { status: 429 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsedInput = voiceTranscriptRequestSchema.safeParse(body);
  if (!parsedInput.success) {
    const firstIssue = parsedInput.error.issues[0];
    return Response.json(
      { error: firstIssue?.message || "Invalid transcript" },
      { status: 400 }
    );
  }

  const aiResult = await parseVoiceCommandWithAI(parsedInput.data.transcript);
  if (aiResult.error) {
    return Response.json(
      { error: aiResult.error },
      { status: aiResult.status || 500 }
    );
  }

  const clientMatch = await matchClientsForUser(
    userId,
    aiResult.parsed.clientName
  );

  return Response.json({
    parsed: aiResult.parsed,
    clientMatch,
  });
}
