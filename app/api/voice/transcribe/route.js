import { connection } from "next/server";
import { z } from "zod";
import { getCurrentUserId } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { generateStructuredJson } from "@/lib/services/gemini";

export const maxDuration = 60;

const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB
const MIN_AUDIO_BYTES = 100;

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/m4a",
  "audio/ogg",
  "audio/wav",
  "audio/mpeg",
  "audio/mp3",
  "audio/aac",
  "audio/flac",
]);

const TRANSCRIBE_SCHEMA = {
  type: "OBJECT",
  properties: {
    hasSpeech: { type: "BOOLEAN" },
    transcript: { type: "STRING" },
  },
  required: ["hasSpeech", "transcript"],
};

const transcribeOutputSchema = z.object({
  hasSpeech: z.boolean(),
  transcript: z.string().trim(),
});

function normalizeAudioMimeType(rawType) {
  if (!rawType || typeof rawType !== "string") return "";
  const base = rawType.split(";")[0].trim().toLowerCase();
  if (base === "video/webm") return "audio/webm";
  if (base === "video/mp4") return "audio/mp4";
  if (base === "audio/x-m4a") return "audio/m4a";
  if (base === "audio/x-wav") return "audio/wav";
  return base;
}

export async function POST(request) {
  await connection();

  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rate = await checkRateLimit({
    key: `ai-voice-transcribe:${userId}`,
    limit: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (!rate.allowed) {
    return Response.json(
      { error: "Too many AI transcription requests. Please wait a moment and try again." },
      { status: 429 }
    );
  }

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "Invalid audio upload." }, { status: 400 });
  }

  const audio = formData.get("audio");
  if (!audio || typeof audio.arrayBuffer !== "function") {
    return Response.json({ error: "Audio file is required." }, { status: 400 });
  }

  if (audio.size < MIN_AUDIO_BYTES) {
    return Response.json(
      { error: "Audio recording was empty or too short." },
      { status: 400 }
    );
  }

  if (audio.size > MAX_AUDIO_BYTES) {
    return Response.json(
      { error: "Audio recording exceeds the 10 MB limit." },
      { status: 400 }
    );
  }

  const mimeType = normalizeAudioMimeType(audio.type);
  if (!ALLOWED_AUDIO_MIME_TYPES.has(mimeType)) {
    return Response.json(
      { error: `Unsupported audio format (${audio.type || "unknown"}).` },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await audio.arrayBuffer());
  const base64Audio = buffer.toString("base64");

  const systemInstruction = [
    "You transcribe short voice commands and questions for ClientPulse CRM.",
    "Rules:",
    "- Transcribe the spoken audio accurately in the exact language(s) spoken without translating.",
    "- Write Hindi words in Devanagari script. Write English words in English (Latin script).",
    "- For Hinglish, keep Hindi words in Devanagari and English words in English.",
    "- If the audio contains only silence, background noise, or no intelligible speech, set hasSpeech to false and transcript to \"\".",
    "- Never invent, guess, or add words that were not spoken.",
  ].join("\n");

  const aiResult = await generateStructuredJson({
    contents: [
      {
        role: "user",
        parts: [
          { text: "Transcribe this audio recording." },
          {
            inlineData: {
              mimeType,
              data: base64Audio,
            },
          },
        ],
      },
    ],
    systemInstruction,
    responseSchema: TRANSCRIBE_SCHEMA,
    temperature: 0,
  });

  if (aiResult.error) {
    return Response.json(
      { error: aiResult.error },
      { status: aiResult.status || 502 }
    );
  }

  const validated = transcribeOutputSchema.safeParse(aiResult.data);
  if (!validated.success) {
    return Response.json(
      { error: "AI returned an invalid transcription format." },
      { status: 502 }
    );
  }

  const cleanTranscript = validated.data.hasSpeech
    ? validated.data.transcript
    : "";

  return Response.json({
    hasSpeech: Boolean(cleanTranscript),
    transcript: cleanTranscript,
  });
}
