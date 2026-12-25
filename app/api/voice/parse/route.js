import { connection } from "next/server";
import { getCurrentUserId } from "@/lib/auth";
import { voiceTranscriptRequestSchema } from "@/lib/validations/voice";
import { askClassificationSchema } from "@/lib/validations/ask";
import {
  parseVoiceCommandWithAI,
  matchClientsForUser,
} from "@/lib/services/voice";
import {
  classifyVoiceTranscript,
  answerCrmQuestion,
} from "@/lib/services/ask";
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

  const { transcript } = parsedInput.data;

  // Handle client disambiguation follow-up for a question without re-classifying
  if (
    typeof body?.selectedClientId === "string" &&
    body.selectedClientId.trim() &&
    body?.intentOverride
  ) {
    const validatedIntent = askClassificationSchema.safeParse(
      body.intentOverride
    );
    if (validatedIntent.success) {
      const qRes = await answerCrmQuestion(
        userId,
        transcript,
        validatedIntent.data,
        body.selectedClientId.trim()
      );
      if (qRes.error) {
        return Response.json(
          { error: qRes.error },
          { status: qRes.httpStatus || 500 }
        );
      }
      return Response.json({ mode: "question", ...qRes });
    }
  }

  const classified = await classifyVoiceTranscript(transcript);
  if (classified.error) {
    return Response.json(
      { error: classified.error },
      { status: classified.status || 500 }
    );
  }

  if (
    classified.classification.mode === "unsupported" ||
    classified.classification.mode === "clarification"
  ) {
    return Response.json({
      mode: "question",
      status: "no_results",
      answer:
        classified.classification.message ||
        "Please clarify which record you are referring to.",
      sources: [],
    });
  }

  if (classified.classification.mode === "question") {
    const qRes = await answerCrmQuestion(
      userId,
      transcript,
      classified.classification
    );
    if (qRes.error) {
      return Response.json(
        { error: qRes.error },
        { status: qRes.httpStatus || 500 }
      );
    }
    return Response.json({ mode: "question", ...qRes });
  }

  const aiResult = await parseVoiceCommandWithAI(transcript);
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
    mode: "command",
    parsed: aiResult.parsed,
    clientMatch,
  });
}
