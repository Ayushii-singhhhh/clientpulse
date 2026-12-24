import connectDB from "@/lib/db";
import Client from "@/models/Client";
import { getISTDateKey, IST_TIMEZONE } from "@/lib/dates";
import { voiceParsedOutputSchema } from "@/lib/validations/voice";
import { generateStructuredJson } from "@/lib/services/gemini";

const Type = {
  OBJECT: "OBJECT",
  STRING: "STRING",
  ARRAY: "ARRAY",
  NUMBER: "NUMBER",
  BOOLEAN: "BOOLEAN",
};

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    createNewClient: { type: Type.BOOLEAN, nullable: true },
    clientName: { type: Type.STRING, nullable: true },
    companyName: { type: Type.STRING, nullable: true },
    phone: { type: Type.STRING, nullable: true },
    email: { type: Type.STRING, nullable: true },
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
          reminderAt: { type: Type.STRING, nullable: true },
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
    "- Extract clientName, companyName, phone, and email as separate fields whenever spoken (in English, Hindi, or Hinglish, e.g. 'naya client Ayushi Singh, company Star Chain').",
    "- Set createNewClient to true ONLY if the user explicitly asks to add or create a new client (e.g. 'add new client XYZ', 'create new client ...', 'naya client banao ...'); otherwise false.",
    "- If the command is only adding a new client (no requirement, no past interaction, no task, no quotation), set interaction to null, tasks to [], and quotation to null.",
    "- If the user mentions client requirements without asking for a task or quotation (e.g. 'requirement is product based website'), set interaction with type 'requirement', a concise title (e.g. 'Client requirements'), and requirements[] containing each requirement, and keep tasks: [] and quotation: null.",
    "- Future scheduled meetings, calls, or follow-ups (e.g. 'schedule a meeting at 4 pm tomorrow', 'call client next Monday') MUST go into tasks[] (type 'follow_up' or 'task'), NOT interaction. Only put meetings/calls that ALREADY happened (or requirements) into interaction.",
    "- If an interaction is described, set interaction with a concise title in English/clean text, appropriate type, details, any requirements[], and occurredAt as YYYY-MM-DDTHH:mm (IST) ONLY if a specific time was spoken; if no time was spoken (e.g. 'today' or 'aaj'), set occurredAt to null (never invent 00:00).",
    "- For tasks, resolve relative dates like 'today', 'tomorrow', 'kal', 'Monday' using Today in IST. If a specific time was spoken (e.g. '4 pm tomorrow'), set BOTH dueDate and reminderAt to YYYY-MM-DDTHH:mm in IST (e.g. 2026-12-25T16:00). If no time was spoken, set dueDate to YYYY-MM-DD and reminderAt to null.",
    "- For quotation amount, convert INR amounts (e.g. '50k' -> 50000, '1.5 lakh' -> 150000) to a plain number, or null if not stated.",
  ].join("\n");

  const aiResult = await generateStructuredJson({
    contents: transcript,
    systemInstruction,
    responseSchema: RESPONSE_SCHEMA,
    temperature: 0.1,
  });

  if (aiResult.error) {
    return {
      error: aiResult.error,
      status: aiResult.status,
    };
  }

  const validated = voiceParsedOutputSchema.safeParse(aiResult.data);
  if (!validated.success) {
    return {
      error: "AI response did not match expected format. Please try again.",
      status: 502,
    };
  }

  return { parsed: validated.data };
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
      fields.some(
        (f) => f.length >= 2 && (f.includes(target) || target.includes(f))
      );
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
