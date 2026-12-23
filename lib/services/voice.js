import { GoogleGenAI, Type } from "@google/genai";
import connectDB from "@/lib/db";
import Client from "@/models/Client";
import { getISTDateKey, IST_TIMEZONE } from "@/lib/dates";
import { voiceParsedOutputSchema } from "@/lib/validations/voice";

const AI_TIMEOUT_MS = 25000;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    clientName: { type: Type.STRING, nullable: true },
    interaction: {
      type: Type.OBJECT,
      nullable: true,
      properties: {
        type: {
          type: Type.STRING,
          enum: ["call", "meeting", "message", "note", "requirement", "update"],
          nullable: true,
        },
        title: { type: Type.STRING, nullable: true },
        details: { type: Type.STRING, nullable: true },
        requirements: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          nullable: true,
        },
        occurredAt: { type: Type.STRING, nullable: true },
      },
    },
    tasks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          type: {
            type: Type.STRING,
            enum: ["task", "follow_up", "commitment"],
            nullable: true,
          },
          dueDate: { type: Type.STRING, nullable: true },
          priority: {
            type: Type.STRING,
            enum: ["low", "medium", "high"],
            nullable: true,
          },
        },
        required: ["title"],
      },
    },
    quotation: {
      type: Type.OBJECT,
      nullable: true,
      properties: {
        title: { type: Type.STRING, nullable: true },
        amount: { type: Type.NUMBER, nullable: true },
        status: {
          type: Type.STRING,
          enum: ["draft", "sent", "accepted", "rejected"],
          nullable: true,
        },
      },
    },
  },
  required: ["tasks"],
};

function getISTWeekday(date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    weekday: "long",
  }).format(date);
}

export async function parseVoiceCommandWithAI(transcript) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      error: "Gemini API key is not configured on the server.",
      status: 503,
    };
  }

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const now = new Date();
  const todayIST = getISTDateKey(now.toISOString());
  const weekdayIST = getISTWeekday(now);

  const systemInstruction = [
    "You are an assistant for ClientPulse, a Personal CRM and Smart Task Manager.",
    `Today in Asia/Kolkata (IST) is ${weekdayIST}, ${todayIST}.`,
    "The user input may be in English, Hindi, or Hinglish.",
    "Extract structured CRM data strictly from the user's transcript.",
    "Rules:",
    "- Never invent or guess missing facts, dates, amounts, or client names. Use null for missing scalar values, [] for empty arrays, and null for quotation if no quotation/pricing/proposal is mentioned.",
    "- If an interaction is described, set interaction with a concise title in English/clean text, appropriate type, details, any requirements[], and occurredAt as YYYY-MM-DDTHH:mm (IST) ONLY if a specific time was spoken; if no time was spoken (e.g. 'today' or 'aaj'), set occurredAt to null (never invent 00:00).",
    "- For tasks, resolve relative dates like 'today', 'tomorrow', 'kal', 'Monday' to YYYY-MM-DD using Today in IST; otherwise set dueDate to null.",
    "- For quotation amount, convert INR amounts (e.g. '50k' -> 50000, '1.5 lakh' -> 150000) to a plain number, or null if not stated.",
  ].join("\n");

  const ai = new GoogleGenAI({ apiKey });
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const response = await ai.models.generateContent({
      model,
      contents: transcript,
      config: {
        systemInstruction,
        temperature: 0.1,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        abortSignal: controller.signal,
      },
    });

    const rawText = response?.text;
    if (!rawText) {
      return {
        error: "AI returned an empty response. Please edit and try again.",
        status: 502,
      };
    }

    let json;
    try {
      json = JSON.parse(rawText);
    } catch {
      return {
        error: "AI returned invalid JSON. Please edit and try again.",
        status: 502,
      };
    }

    const validated = voiceParsedOutputSchema.safeParse(json);
    if (!validated.success) {
      return {
        error: "AI response did not match expected format. Please try again.",
        status: 502,
      };
    }

    return { parsed: validated.data };
  } catch (error) {
    if (error?.name === "AbortError") {
      return {
        error: "AI request timed out. Please try again.",
        status: 504,
      };
    }

    const status = error?.status || error?.code;
    const message = String(error?.message || "");
    if (status === 429 || message.includes("429") || message.includes("RESOURCE_EXHAUSTED")) {
      return {
        error: "AI rate limit reached (429). Please wait a moment and try again.",
        status: 429,
      };
    }

    console.error("Gemini parse error:", message || "Unknown error");
    return {
      error: "Unable to process voice command right now. Please try again.",
      status: 502,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Match extracted clientName on the server against the current user's clients
 * (name, company, and aliases). Never sends the client list to the AI.
 */
export async function matchClientsForUser(userId, clientName) {
  await connectDB();
  const docs = await Client.find({ userId })
    .select("name company aliases status")
    .sort({ name: 1 })
    .lean();

  const allClients = docs.map((c) => ({
    id: c._id.toString(),
    name: c.name || "",
    company: c.company || "",
    aliases: Array.isArray(c.aliases) ? c.aliases : [],
    status: c.status || "active",
  }));

  const target = clientName ? clientName.trim().toLowerCase() : "";
  if (!target) {
    return {
      matchStatus: "none",
      matchedClientId: null,
      candidates: [],
      clients: allClients,
    };
  }

  const exactMatches = [];
  const partialMatches = [];

  for (const client of allClients) {
    const fields = [
      client.name.toLowerCase(),
      client.company.toLowerCase(),
      ...client.aliases.map((a) => a.toLowerCase()),
    ].filter(Boolean);

    const isExact = fields.some((f) => f === target);
    if (isExact) {
      exactMatches.push(client);
      continue;
    }

    const isPartial =
      target.length >= 2 &&
      fields.some((f) => f.includes(target) || target.includes(f));
    if (isPartial) {
      partialMatches.push(client);
    }
  }

  const candidates = exactMatches.length > 0 ? exactMatches : partialMatches;

  if (candidates.length === 1) {
    return {
      matchStatus: "single",
      matchedClientId: candidates[0].id,
      candidates,
      clients: allClients,
    };
  }

  if (candidates.length > 1) {
    return {
      matchStatus: "multiple",
      matchedClientId: null,
      candidates,
      clients: allClients,
    };
  }

  return {
    matchStatus: "none",
    matchedClientId: null,
    candidates: [],
    clients: allClients,
  };
}
