import { GoogleGenAI } from "@google/genai";

const DEFAULT_TOTAL_TIMEOUT_MS = 40000;
const PER_ATTEMPT_TIMEOUT_MS = 20000;

function isTimeoutError(error) {
  return error?.name === "AbortError";
}

function isServiceUnavailableError(error) {
  const status = error?.status || error?.code;
  const message = String(error?.message || "");
  return (
    status === 503 ||
    message.includes("503") ||
    message.includes("UNAVAILABLE")
  );
}

function isRateLimitError(error) {
  const status = error?.status || error?.code;
  const message = String(error?.message || "");
  return (
    status === 429 ||
    message.includes("429") ||
    message.includes("RESOURCE_EXHAUSTED")
  );
}

function isAuthOrKeyError(error) {
  const status = error?.status || error?.code;
  const message = String(error?.message || "");
  return (
    status === 401 ||
    status === 403 ||
    message.includes("API_KEY_INVALID") ||
    message.includes("API key not valid")
  );
}

/**
 * Call Gemini with structured JSON output, total wait under 45s, and 1 retry
 * on timeout or 503. Never retries on missing/invalid API key or rate limit (429).
 */
export async function generateStructuredJson({
  contents,
  systemInstruction,
  responseSchema,
  temperature = 0.1,
  totalTimeoutMs = DEFAULT_TOTAL_TIMEOUT_MS,
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      error: "Gemini API key is not configured on the server.",
      status: 503,
    };
  }

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const ai = new GoogleGenAI({ apiKey });

  const startedAt = Date.now();
  const deadline = startedAt + totalTimeoutMs;
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 500) {
      return {
        error: "AI request timed out. Please try again.",
        status: 504,
      };
    }

    const attemptTimeoutMs =
      attempt < maxAttempts
        ? Math.min(PER_ATTEMPT_TIMEOUT_MS, remainingMs)
        : remainingMs;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), attemptTimeoutMs);
    const attemptStart = Date.now();

    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          temperature,
          responseMimeType: "application/json",
          responseSchema,
          abortSignal: controller.signal,
        },
      });

      const durationMs = Date.now() - attemptStart;
      console.info(
        `[Gemini] attempt=${attempt} status=ok durationMs=${durationMs}`
      );

      const rawText = response?.text;
      if (!rawText) {
        return {
          error: "AI returned an empty response. Please try again.",
          status: 502,
        };
      }

      try {
        const json = JSON.parse(rawText);
        return { data: json };
      } catch {
        console.error("[Gemini] JSON parse failed");
        return {
          error: "AI returned invalid JSON. Please try again.",
          status: 502,
        };
      }
    } catch (error) {
      const durationMs = Date.now() - attemptStart;

      if (isAuthOrKeyError(error)) {
        console.error(
          `[Gemini] attempt=${attempt} status=auth_error durationMs=${durationMs}`
        );
        return {
          error: "Gemini API key is invalid or unauthorized.",
          status: 401,
        };
      }

      if (isRateLimitError(error)) {
        console.warn(
          `[Gemini] attempt=${attempt} status=rate_limit_429 durationMs=${durationMs}`
        );
        return {
          error: "AI rate limit reached (429). Please wait a moment and try again.",
          status: 429,
        };
      }

      const timedOut = isTimeoutError(error);
      const unavailable = isServiceUnavailableError(error);
      const retryable = timedOut || unavailable;

      console.warn(
        `[Gemini] attempt=${attempt} status=${
          timedOut ? "timeout" : unavailable ? "503" : "error"
        } durationMs=${durationMs} retrying=${retryable && attempt < maxAttempts}`
      );

      if (retryable && attempt < maxAttempts) {
        continue;
      }

      if (timedOut) {
        return {
          error: "AI request timed out. Please try again.",
          status: 504,
        };
      }

      if (unavailable) {
        return {
          error: "AI service is temporarily unavailable (503). Please try again.",
          status: 503,
        };
      }

      console.error("[Gemini] request failed:", error?.message || "Unknown error");
      return {
        error: "Unable to process AI request right now. Please try again.",
        status: 502,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  return {
    error: "Unable to process AI request right now. Please try again.",
    status: 502,
  };
}
