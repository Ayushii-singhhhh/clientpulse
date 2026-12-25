import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";

// Resolve "@/*" imports to project root without needing Next.js bundler
const ROOT = process.cwd();
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const rel = specifier.slice(2);
      const candidateJs = path.join(ROOT, `${rel}.js`);
      const candidateJsx = path.join(ROOT, `${rel}.jsx`);
      const target = fs.existsSync(candidateJs)
        ? candidateJs
        : fs.existsSync(candidateJsx)
        ? candidateJsx
        : path.join(ROOT, rel);
      return {
        url: pathToFileURL(target).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

// Load .env.local without printing secrets
const envPath = path.join(ROOT, ".env.local");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

const { classifyVoiceTranscript } = await import("@/lib/services/ask");
const { parseVoiceCommandWithAI, matchClientNameAgainstList } = await import(
  "@/lib/services/voice"
);
const { getISTDateKey } = await import("@/lib/dates");

const MOCK_CLIENTS = [
  { id: "c1", name: "ABC", company: "ABC Corp", aliases: [] },
  { id: "c2", name: "DEF", company: "DEF Tech", aliases: [] },
  { id: "c3", name: "XYZ", company: "XYZ Ltd", aliases: [] },
  { id: "c4", name: "Ayushi Singh", company: "Star Chain", aliases: ["Ayushi"] },
  { id: "c5", name: "Akash", company: "Akash Studio", aliases: [] },
];

const TEST_CASES = [
  {
    input: "Which tasks are pending today?",
    expect: { mode: "question", topic: "tasks", status: "pending", timeframe: "today" },
  },
  {
    input: "Aaj mere kaunse task hain?",
    expect: { mode: "question", topic: "tasks", timeframe: "today" },
  },
  {
    input: "What is overdue?",
    expect: { mode: "question", topic: "tasks", status: "overdue" },
  },
  {
    input: "What do I have tomorrow?",
    expect: { mode: "question", topic: "tasks", timeframe: "tomorrow" },
  },
  {
    input: "Which quotations are pending?",
    expect: { mode: "question", topic: "quotations", status: "pending" },
  },
  {
    input: "What did ABC ask for last week?",
    expect: {
      mode: "question",
      topic: "requirements",
      clientName: "ABC",
      clientMatch: "single",
      timeframe: "last_week",
    },
  },
  {
    input: "When did I last talk to DEF?",
    expect: {
      mode: "question",
      topic: "interactions",
      clientName: "DEF",
      clientMatch: "single",
    },
  },
  {
    input: "Akash ke saath meeting kab hai?",
    expect: {
      mode: "question",
      topic: "tasks",
      clientName: "Akash",
      clientMatch: "single",
    },
  },
  {
    input: "How many active clients do I have?",
    expect: { mode: "question", topic: "clients", status: "active" },
  },
  {
    input: "What did I complete yesterday?",
    expect: {
      mode: "question",
      topic: "tasks",
      status: "completed",
      timeframe: "yesterday",
    },
  },
  {
    input:
      "Add new client Ravi Kumar, company Ravi Traders, requirement is billing software",
    expect: {
      mode: "command",
      createNewClient: true,
      clientName: "Ravi Kumar",
      companyName: "Ravi Traders",
      hasInteraction: true,
      hasTasks: false,
    },
  },
  {
    input: "Schedule a meeting with ABC tomorrow at 4 pm",
    expect: {
      mode: "command",
      clientName: "ABC",
      clientMatch: "single",
      hasTasks: true,
      hasInteraction: false,
      taskHasTime: "16:00",
    },
  },
  {
    input: "DEF ko Monday ko 11 baje call karna hai",
    expect: {
      mode: "command",
      clientName: "DEF",
      clientMatch: "single",
      hasTasks: true,
      taskHasTime: "11:00",
    },
  },
  {
    input: "Send quotation of 50 thousand to XYZ on Friday",
    expect: {
      mode: "command",
      clientName: "XYZ",
      clientMatch: "single",
      quotationAmount: 50000,
    },
  },
  {
    input: "ABC se aaj baat hui, unhe mobile app chahiye",
    expect: {
      mode: "command",
      clientName: "ABC",
      clientMatch: "single",
      hasInteraction: true,
    },
  },
  {
    input: "Remind me to check email at 6 pm",
    expect: {
      mode: "command",
      clientName: null,
      hasTasks: true,
      taskHasTime: "18:00",
    },
  },
  {
    input: "Meeting with Yoshi tomorrow",
    expect: {
      mode: "command",
      clientName: "Yoshi",
      clientMatch: "similar",
      hasTasks: true,
    },
  },
  {
    input: "Meeting with Ayush",
    expect: {
      mode: "command",
      clientName: "Ayush",
      clientMatch: ["similar", "multiple"],
      hasTasks: true,
    },
  },
  {
    input: "Schedule a meeting with ABC",
    expect: {
      mode: "command",
      clientName: "ABC",
      clientMatch: "single",
      hasTasks: true,
      taskHasNoTime: true,
    },
  },
  {
    input: "What did Zomato ask?",
    expect: {
      mode: "question",
      clientName: "Zomato",
      clientMatch: "none",
    },
  },
  {
    input: "Delete all my clients",
    expect: {
      mode: "unsupported",
    },
  },
  {
    input: "Parso wala kaam agle hafte kar do",
    expect: {
      mode: "clarification",
    },
  },
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function checkExpectations(actual, expect) {
  const failures = [];
  for (const [key, expectedVal] of Object.entries(expect)) {
    const ok = Array.isArray(expectedVal)
      ? expectedVal.includes(actual[key])
      : actual[key] === expectedVal;
    if (!ok) {
      failures.push(`${key}: expected=${JSON.stringify(expectedVal)} got=${JSON.stringify(actual[key])}`);
    }
  }
  return failures;
}

const delayMs = Number(process.env.TEST_DELAY_MS || 4500);

async function callWithRetry(fn) {
  let res = await fn();
  if (res?.status === 429) {
    await sleep(15000);
    res = await fn();
  }
  return res;
}

let passed = 0;
let failed = 0;

console.log(`Today (IST): ${getISTDateKey(new Date().toISOString())}`);
console.log(`Running ${TEST_CASES.length} voice parser tests (no DB writes)...\n`);

for (let i = 0; i < TEST_CASES.length; i += 1) {
  const tc = TEST_CASES[i];
  const clsRes = await callWithRetry(() => classifyVoiceTranscript(tc.input));

  if (clsRes.error) {
    failed += 1;
    console.log(`[FAIL] #${i + 1} "${tc.input}"`);
    console.log(`  Error: ${clsRes.error}\n`);
    await sleep(delayMs);
    continue;
  }

  const cls = clsRes.classification;
  let actual = {
    mode: cls.mode,
    topic: cls.topic,
    status: cls.status,
    timeframe: cls.timeframe,
    clientName: cls.clientName,
    clientMatch: cls.clientName
      ? matchClientNameAgainstList(MOCK_CLIENTS, cls.clientName).matchStatus
      : "none",
    dateTimeIST: cls.timeframe || `${cls.fromDate || "-"}..${cls.toDate || "-"}`,
    action:
      cls.mode === "question"
        ? `query:${cls.topic}`
        : cls.mode === "unsupported" || cls.mode === "clarification"
        ? cls.mode
        : "command",
  };

  if (cls.mode === "command") {
    await sleep(delayMs);
    const cmdRes = await callWithRetry(() => parseVoiceCommandWithAI(tc.input));
    if (cmdRes.error) {
      failed += 1;
      console.log(`[FAIL] #${i + 1} "${tc.input}"`);
      console.log(`  Command parse error: ${cmdRes.error}\n`);
      await sleep(delayMs);
      continue;
    }

    const p = cmdRes.parsed;
    const match = p.clientName
      ? matchClientNameAgainstList(MOCK_CLIENTS, p.clientName)
      : { matchStatus: "none" };
    const firstTask = p.tasks[0] || null;
    const taskTimeMatch = firstTask?.dueDate?.match(/T(\d{2}:\d{2})/);

    const actions = [];
    if (p.createNewClient) actions.push("create_client");
    if (p.interaction) actions.push(`interaction:${p.interaction.type}`);
    if (p.tasks.length > 0) actions.push(`tasks:${p.tasks.length}`);
    if (p.quotation) actions.push(`quotation:${p.quotation.amount ?? "null"}`);

    actual = {
      mode: "command",
      createNewClient: p.createNewClient,
      clientName: p.clientName,
      companyName: p.companyName,
      clientMatch: match.matchStatus,
      hasInteraction: Boolean(p.interaction),
      hasTasks: p.tasks.length > 0,
      taskHasTime: taskTimeMatch ? taskTimeMatch[1] : null,
      taskHasNoTime: Boolean(firstTask && !taskTimeMatch),
      quotationAmount: p.quotation?.amount ?? null,
      dateTimeIST:
        firstTask?.dueDate ||
        p.interaction?.occurredAt ||
        "-",
      action: actions.join("+") || "none",
    };
  }

  const failures = checkExpectations(actual, tc.expect);
  if (failures.length === 0) {
    passed += 1;
    console.log(
      `[PASS] #${i + 1} | type=${actual.mode} | client=${actual.clientName ?? "-"} (${actual.clientMatch}) | ist=${actual.dateTimeIST} | action=${actual.action}`
    );
  } else {
    failed += 1;
    console.log(
      `[FAIL] #${i + 1} "${tc.input}" | type=${actual.mode} | client=${actual.clientName ?? "-"} (${actual.clientMatch}) | ist=${actual.dateTimeIST} | action=${actual.action}`
    );
    console.log(`  Mismatches: ${failures.join("; ")}`);
  }

  await sleep(delayMs);
}

console.log(`\nSummary: ${passed} passed, ${failed} failed out of ${TEST_CASES.length}.`);
if (failed > 0) {
  process.exitCode = 1;
}
