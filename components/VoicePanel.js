"use client";

import { useState, useRef, useEffect, forwardRef, useImperativeHandle } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Mic,
  MicOff,
  X,
  Sparkles,
  Loader2,
  Plus,
  Trash2,
  CheckCircle2,
} from "lucide-react";
import { confirmVoiceCommandAction } from "@/app/actions/voice";
import {
  formatISTDateTime,
  getISTDateKey,
  toISTDateTimeLocalInput,
} from "@/lib/dates";

function resolveInteractionOccurredAtInput(rawOccurredAt) {
  const now = new Date();
  const nowInput = toISTDateTimeLocalInput(now);
  if (!rawOccurredAt) {
    return nowInput;
  }

  const trimmed = String(rawOccurredAt).trim();
  const todayKey = getISTDateKey(now);

  if (
    /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ||
    /^\d{4}-\d{2}-\d{2}T00:00(:00)?$/.test(trimmed)
  ) {
    const datePart = trimmed.slice(0, 10);
    if (datePart === todayKey) {
      return nowInput;
    }
    return `${datePart}T${nowInput.slice(11)}`;
  }

  return toISTDateTimeLocalInput(trimmed) || nowInput;
}

function extractISTDateAndTime(rawDueDate) {
  if (!rawDueDate) return { dueDate: "", dueTime: "" };
  const trimmed = String(rawDueDate).trim();
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?/);
  if (match) {
    const time = match[2] && match[2] !== "23:59" ? match[2] : "";
    return { dueDate: match[1], dueTime: time };
  }
  return { dueDate: getISTDateKey(trimmed), dueTime: "" };
}

function buildPreviewFromParse(parsed, clientMatch) {
  const matchStatus = clientMatch?.matchStatus || "none";
  const matchedClientId = clientMatch?.matchedClientId || "";
  const clients = clientMatch?.clients || [];
  const candidates = clientMatch?.candidates || [];

  let clientMode = "existing";
  let effectiveClientId = matchedClientId;
  if (parsed?.createNewClient) {
    clientMode = "new";
    effectiveClientId = "";
  } else if (matchStatus === "none") {
    clientMode = parsed?.clientName ? "new" : "none";
  }

  const hasInteraction = Boolean(
    parsed?.interaction &&
      (parsed.interaction.title ||
        parsed.interaction.details ||
        (parsed.interaction.requirements &&
          parsed.interaction.requirements.length > 0))
  );

  const hasQuotation = Boolean(
    parsed?.quotation &&
      (parsed.quotation.title || parsed.quotation.amount !== null)
  );

  return {
    matchStatus,
    candidates,
    clients,
    clientMode,
    clientId: effectiveClientId,
    newClientName: parsed?.clientName || "",
    newClientCompany: parsed?.companyName || "",
    newClientPhone: parsed?.phone || "",
    newClientEmail: parsed?.email || "",
    createNewClientRequested: Boolean(parsed?.createNewClient),
    interaction: {
      include: hasInteraction,
      type: parsed?.interaction?.type || "note",
      title: parsed?.interaction?.title || "",
      details: parsed?.interaction?.details || "",
      requirementsText: Array.isArray(parsed?.interaction?.requirements)
        ? parsed.interaction.requirements.join("\n")
        : "",
      occurredAt: resolveInteractionOccurredAtInput(
        parsed?.interaction?.occurredAt
      ),
    },
    tasks: (parsed?.tasks || []).map((t, idx) => {
      const { dueDate, dueTime } = extractISTDateAndTime(t.dueDate);
      const reminderAt = t.reminderAt
        ? toISTDateTimeLocalInput(t.reminderAt)
        : dueDate && dueTime
        ? `${dueDate}T${dueTime}`
        : "";
      return {
        key: `vt-${idx}-${Date.now()}`,
        title: t.title || "",
        type: t.type || "task",
        dueDate,
        dueTime,
        reminderAt,
        priority: t.priority || "medium",
      };
    }),
    quotation: {
      include: hasQuotation,
      title: parsed?.quotation?.title || "",
      amount:
        parsed?.quotation?.amount !== null &&
        parsed?.quotation?.amount !== undefined
          ? String(parsed.quotation.amount)
          : "",
      status: parsed?.quotation?.status || "draft",
    },
  };
}

function canAutoSaveParsed(parsed, clientMatch, nextPreview) {
  const matchStatus = clientMatch?.matchStatus || "none";

  // Similar or multiple matches are ambiguous -> never auto-save
  if (matchStatus === "multiple" || matchStatus === "similar") {
    return false;
  }

  let clientCertain = false;
  if (nextPreview.clientMode === "new") {
    clientCertain = nextPreview.newClientName.trim().length > 0;
  } else if (nextPreview.clientMode === "existing") {
    clientCertain = matchStatus === "single" && Boolean(nextPreview.clientId);
  } else if (nextPreview.clientMode === "none") {
    clientCertain =
      !parsed?.clientName &&
      !nextPreview.interaction.include &&
      !nextPreview.quotation.include &&
      nextPreview.tasks.length > 0;
  }

  if (!clientCertain) return false;

  const hasAnyAction =
    nextPreview.clientMode === "new" ||
    nextPreview.interaction.include ||
    nextPreview.tasks.length > 0 ||
    nextPreview.quotation.include;

  if (!hasAnyAction) return false;

  if (
    nextPreview.interaction.include &&
    !nextPreview.interaction.title.trim()
  ) {
    return false;
  }

  if (nextPreview.quotation.include) {
    const amt = Number(nextPreview.quotation.amount);
    if (
      !nextPreview.quotation.title.trim() ||
      nextPreview.quotation.amount === "" ||
      !Number.isFinite(amt) ||
      amt < 0
    ) {
      return false;
    }
  }

  if (nextPreview.tasks.some((t) => !t.title.trim())) {
    return false;
  }

  return true;
}

function buildConfirmPayload(targetPreview, forceSave = false) {
  return {
    forceSave,
    clientMode: targetPreview.clientMode,
    clientId: targetPreview.clientId || null,
    newClientName: targetPreview.newClientName || null,
    newClientCompany: targetPreview.newClientCompany || null,
    newClientPhone: targetPreview.newClientPhone || null,
    newClientEmail: targetPreview.newClientEmail || null,
    interaction: targetPreview.interaction.include
      ? {
          include: true,
          type: targetPreview.interaction.type || "note",
          title: targetPreview.interaction.title || "",
          details: targetPreview.interaction.details || "",
          requirements: targetPreview.interaction.requirementsText
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean),
          occurredAt: targetPreview.interaction.occurredAt || null,
        }
      : { include: false },
    tasks: targetPreview.tasks
      .filter((t) => t.title.trim().length > 0)
      .map((t) => ({
        title: t.title.trim(),
        type: t.type || "task",
        dueDate: t.dueDate
          ? t.dueTime
            ? `${t.dueDate}T${t.dueTime}`
            : t.dueDate
          : null,
        reminderAt: t.reminderAt || null,
        priority: t.priority || "medium",
      })),
    quotation: targetPreview.quotation.include
      ? {
          include: true,
          title: targetPreview.quotation.title || "",
          amount:
            targetPreview.quotation.amount === ""
              ? null
              : Number(targetPreview.quotation.amount),
          status: targetPreview.quotation.status || "draft",
        }
      : { include: false },
  };
}

const VoicePanel = forwardRef(function VoicePanel(
  { isOpen, onClose, onSavedSuccess },
  ref
) {
  const router = useRouter();
  const recognitionRef = useRef(null);
  const sessionIdRef = useRef(0);
  const committedTranscriptRef = useRef("");
  const sessionFinalRef = useRef("");
  const sessionInterimRef = useRef("");
  const hasSpokenRef = useRef(false);
  const shouldKeepListeningRef = useRef(false);
  const hadErrorRef = useRef(false);
  const langRef = useRef("en-IN");
  const transcriptRef = useRef("");
  const silenceTimerRef = useRef(null);

  const [lang, setLang] = useState("en-IN");
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [speechNotice, setSpeechNotice] = useState("");

  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState("");
  const [preview, setPreview] = useState(null);
  const [questionResult, setQuestionResult] = useState(null);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [savedSummary, setSavedSummary] = useState(null);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore cleanup stop errors
        }
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e) {
      if (e.key === "Escape" && !parsing && !saving) {
        shouldKeepListeningRef.current = false;
        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
        }
        if (recognitionRef.current) {
          try {
            recognitionRef.current.stop();
          } catch {
            // ignore
          }
          recognitionRef.current = null;
        }
        setRecording(false);
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, parsing, saving, onClose]);

  function mergeTranscriptParts(existing, addition) {
    const a = (existing || "").trim();
    const b = (addition || "").trim();
    if (!a) return b;
    if (!b) return a;

    const aLower = a.toLowerCase();
    const bLower = b.toLowerCase();
    if (aLower === bLower || aLower.endsWith(` ${bLower}`)) {
      return a;
    }

    const aWords = a.split(/\s+/);
    const bWords = b.split(/\s+/);
    const maxOverlap = Math.min(aWords.length, bWords.length, 6);
    for (let len = maxOverlap; len >= 1; len -= 1) {
      const aTail = aWords.slice(-len).join(" ").toLowerCase();
      const bHead = bWords.slice(0, len).join(" ").toLowerCase();
      if (aTail === bHead) {
        const rest = bWords.slice(len).join(" ");
        return rest ? `${a} ${rest}` : a;
      }
    }

    return `${a} ${b}`;
  }

  function clearSilenceTimer() {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }

  function teardownRecognition() {
    const current = recognitionRef.current;
    if (!current) return;
    recognitionRef.current = null;
    current.onresult = null;
    current.onspeechstart = null;
    current.onerror = null;
    current.onend = null;
    try {
      current.abort();
    } catch {
      try {
        current.stop();
      } catch {
        // ignore
      }
    }
  }

  function stopRecording() {
    shouldKeepListeningRef.current = false;
    sessionIdRef.current += 1;
    clearSilenceTimer();
    const pending = mergeTranscriptParts(
      sessionFinalRef.current,
      sessionInterimRef.current
    );
    if (pending) {
      committedTranscriptRef.current = mergeTranscriptParts(
        committedTranscriptRef.current,
        pending
      );
      sessionFinalRef.current = "";
      sessionInterimRef.current = "";
      transcriptRef.current = committedTranscriptRef.current;
      setTranscript(committedTranscriptRef.current);
    }
    teardownRecognition();
    setRecording(false);
  }

  function scheduleSilenceAutoParse() {
    if (!hasSpokenRef.current || !shouldKeepListeningRef.current) return;
    clearSilenceTimer();
    silenceTimerRef.current = setTimeout(() => {
      silenceTimerRef.current = null;
      if (!shouldKeepListeningRef.current) return;
      const currentText = transcriptRef.current.trim();
      if (currentText.length < 2) return;
      stopRecording();
      runParse(currentText, { autoSaveIfCertain: true });
    }, 5000);
  }

  function createAndStartSession(SpeechRecognition) {
    teardownRecognition();
    const mySessionId = sessionIdRef.current + 1;
    sessionIdRef.current = mySessionId;
    sessionFinalRef.current = "";
    sessionInterimRef.current = "";

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = langRef.current;
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onspeechstart = () => {
        if (sessionIdRef.current !== mySessionId) return;
        if (hasSpokenRef.current && shouldKeepListeningRef.current) {
          scheduleSilenceAutoParse();
        }
      };

      recognition.onresult = (event) => {
        if (sessionIdRef.current !== mySessionId) return;

        let sessionFinal = "";
        let sessionInterim = "";

        for (let i = 0; i < event.results.length; i += 1) {
          const piece = (event.results[i][0]?.transcript || "").trim();
          if (!piece) continue;
          if (event.results[i].isFinal) {
            sessionFinal += (sessionFinal ? " " : "") + piece;
          } else {
            sessionInterim += (sessionInterim ? " " : "") + piece;
          }
        }

        sessionFinalRef.current = sessionFinal;
        sessionInterimRef.current = sessionInterim;

        const withFinal = mergeTranscriptParts(
          committedTranscriptRef.current,
          sessionFinal
        );
        const nextTranscript = mergeTranscriptParts(withFinal, sessionInterim);
        transcriptRef.current = nextTranscript;
        setTranscript(nextTranscript);

        if (
          (sessionFinal || sessionInterim) &&
          shouldKeepListeningRef.current
        ) {
          hasSpokenRef.current = true;
          scheduleSilenceAutoParse();
        }
      };

      recognition.onerror = (event) => {
        if (sessionIdRef.current !== mySessionId) return;
        hadErrorRef.current = true;
        shouldKeepListeningRef.current = false;
        clearSilenceTimer();
        if (
          event.error === "not-allowed" ||
          event.error === "service-not-allowed"
        ) {
          setSpeechNotice(
            "Microphone permission was denied. You can still type your command below."
          );
        } else if (event.error !== "aborted") {
          setSpeechNotice(
            `Voice capture stopped (${event.error}). You can edit or type your command below.`
          );
        }
        recognitionRef.current = null;
        setRecording(false);
      };

      recognition.onend = () => {
        if (sessionIdRef.current !== mySessionId) return;

        const sessionText = mergeTranscriptParts(
          sessionFinalRef.current,
          sessionInterimRef.current
        );
        if (sessionText) {
          committedTranscriptRef.current = mergeTranscriptParts(
            committedTranscriptRef.current,
            sessionText
          );
          transcriptRef.current = committedTranscriptRef.current;
          setTranscript(committedTranscriptRef.current);
        }
        sessionFinalRef.current = "";
        sessionInterimRef.current = "";

        if (shouldKeepListeningRef.current && !hadErrorRef.current) {
          createAndStartSession(SpeechRecognition);
          return;
        }
        recognitionRef.current = null;
        setRecording(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setRecording(true);
    } catch {
      if (sessionIdRef.current !== mySessionId) return;
      hadErrorRef.current = true;
      shouldKeepListeningRef.current = false;
      clearSilenceTimer();
      recognitionRef.current = null;
      setSpeechNotice(
        "Could not start microphone. Please type your command below."
      );
      setRecording(false);
    }
  }

  function startRecording() {
    setSpeechNotice("");
    setParseError("");

    if (shouldKeepListeningRef.current && recognitionRef.current) {
      return;
    }

    const SpeechRecognition =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null;

    if (!SpeechRecognition) {
      shouldKeepListeningRef.current = false;
      setSpeechNotice(
        "Speech recognition is not supported in this browser. You can type or paste your command below."
      );
      return;
    }

    hadErrorRef.current = false;
    shouldKeepListeningRef.current = true;
    committedTranscriptRef.current = transcriptRef.current.trim();
    hasSpokenRef.current = committedTranscriptRef.current.length >= 2;
    if (hasSpokenRef.current) {
      scheduleSilenceAutoParse();
    } else {
      clearSilenceTimer();
    }

    createAndStartSession(SpeechRecognition);
  }

  function resetStateKeepLanguage() {
    committedTranscriptRef.current = "";
    sessionFinalRef.current = "";
    sessionInterimRef.current = "";
    hasSpokenRef.current = false;
    transcriptRef.current = "";
    clearSilenceTimer();
    setTranscript("");
    setSpeechNotice("");
    setParseError("");
    setPreview(null);
    setQuestionResult(null);
    setSaveError("");
    setDuplicateWarning(null);
    setSavedSummary(null);
  }

  useImperativeHandle(ref, () => ({
    startListening: () => {
      resetStateKeepLanguage();
      startRecording();
    },
  }));

  if (!isOpen) return null;

  function handleToggleRecording() {
    if (recording) {
      stopRecording();
    } else {
      startRecording();
    }
  }

  async function submitConfirmPayload(payload, targetPreview, { isAutoSaved = false } = {}) {
    setSaveError("");
    if (!payload.forceSave) {
      setDuplicateWarning(null);
    }
    setSaving(true);

    try {
      const result = await confirmVoiceCommandAction(payload);
      if (result?.duplicateWarning) {
        setPreview(targetPreview);
        setDuplicateWarning(result.duplicateWarning);
        setSaving(false);
        return;
      }

      if (result?.error) {
        setPreview(targetPreview);
        setSaveError(result.error);
        setSaving(false);
        return;
      }

      stopRecording();
      const summary = result.summary || {};
      const todayIST = getISTDateKey(new Date().toISOString());
      const hasTaskDueToday = payload.tasks.some(
        (t) => t.dueDate && getISTDateKey(t.dueDate) === todayIST
      );

      let destination = "/";
      if (summary.createdTasksCount > 0) {
        destination = hasTaskDueToday ? "/tasks?tab=today" : "/tasks?tab=all";
      } else if (summary.clientId) {
        destination = `/clients/${summary.clientId}`;
      }

      const parts = [];
      if (summary.createdClient) parts.push("1 new client");
      if (summary.createdInteraction) parts.push("1 interaction");
      if (summary.createdTasksCount > 0) {
        parts.push(
          `${summary.createdTasksCount} ${
            summary.createdTasksCount === 1 ? "task" : "tasks"
          }`
        );
      }
      if (summary.createdQuotation) parts.push("1 quotation");

      const forWhom = summary.clientName ? ` for ${summary.clientName}` : "";
      const whenText = summary.savedAtIso
        ? ` at ${formatISTDateTime(summary.savedAtIso)} (IST)`
        : "";
      const prefix = isAutoSaved ? "Auto-saved" : "Saved";
      const toastMessage =
        parts.length > 0
          ? `${prefix} ${parts.join(", ")}${forWhom}${whenText}.`
          : `${prefix}${forWhom}${whenText}.`;

      setDuplicateWarning(null);
      setPreview(null);
      setTranscript("");
      committedTranscriptRef.current = "";
      transcriptRef.current = "";

      onClose();
      if (onSavedSuccess) {
        onSavedSuccess({
          message: toastMessage,
          undoPayload: summary.undoPayload || null,
          durationMs: 10000,
        });
      }
      router.push(destination);
      router.refresh();
    } catch {
      setPreview(targetPreview);
      setSaveError("Unable to save right now. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function runParse(
    rawTranscript,
    {
      autoSaveIfCertain = false,
      selectedClientId = null,
      intentOverride = null,
    } = {}
  ) {
    if (recording) stopRecording();
    clearSilenceTimer();
    setParseError("");
    setSaveError("");
    setDuplicateWarning(null);
    setSavedSummary(null);
    if (!selectedClientId) {
      setQuestionResult(null);
    }
    setParsing(true);

    try {
      const res = await fetch("/api/voice/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: rawTranscript,
          ...(selectedClientId ? { selectedClientId, intentOverride } : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setParseError(data?.error || "Failed to parse voice command.");
        setParsing(false);
        return;
      }

      if (data.mode === "question") {
        setPreview(null);
        setQuestionResult(data);
        setParsing(false);
        return;
      }

      setQuestionResult(null);
      const nextPreview = buildPreviewFromParse(data.parsed, data.clientMatch);
      setParsing(false);

      if (
        autoSaveIfCertain &&
        canAutoSaveParsed(data.parsed, data.clientMatch, nextPreview)
      ) {
        await submitConfirmPayload(
          buildConfirmPayload(nextPreview, false),
          nextPreview,
          { isAutoSaved: true }
        );
        return;
      }

      setPreview(nextPreview);
    } catch {
      setParseError("Network error while parsing command. Your transcript is preserved.");
      setParsing(false);
    }
  }

  function handleParse() {
    runParse(transcript, { autoSaveIfCertain: false });
  }

  async function handleConfirmSave(forceSave = false) {
    if (!preview || saving) return;
    await submitConfirmPayload(buildConfirmPayload(preview, forceSave), preview, {
      isAutoSaved: false,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-panel-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Mic className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="voice-panel-title"
                className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Voice Command
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Speak or type in English, Hindi, or Hinglish
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopRecording();
              onClose();
            }}
            disabled={parsing || saving}
            className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
            aria-label="Close voice panel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {savedSummary && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>Saved successfully!</span>
              </div>
              <p className="text-xs text-emerald-700 dark:text-emerald-400">
                Created{" "}
                {savedSummary.createdInteraction ? "1 interaction" : "0 interactions"}
                , {savedSummary.createdTasksCount}{" "}
                {savedSummary.createdTasksCount === 1 ? "task" : "tasks"},{" "}
                {savedSummary.createdQuotation ? "1 quotation" : "0 quotations"}.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                {savedSummary.clientId && (
                  <Link
                    href={`/clients/${savedSummary.clientId}`}
                    onClick={onClose}
                    className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Open Client Profile
                  </Link>
                )}
                <Link
                  href="/tasks"
                  onClick={onClose}
                  className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  View Tasks
                </Link>
              </div>
            </div>
          )}

          {/* Language toggle + Mic Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-1"
              role="group"
              aria-label="Speech recognition language"
            >
              <button
                type="button"
                disabled={recording}
                onClick={() => setLang("en-IN")}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  lang === "en-IN"
                    ? "bg-indigo-600 text-white"
                    : "text-zinc-600 dark:text-zinc-300"
                }`}
              >
                English (en-IN)
              </button>
              <button
                type="button"
                disabled={recording}
                onClick={() => setLang("hi-IN")}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  lang === "hi-IN"
                    ? "bg-indigo-600 text-white"
                    : "text-zinc-600 dark:text-zinc-300"
                }`}
              >
                Hindi (hi-IN)
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              {recording && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Listening...
                </span>
              )}

              <button
                type="button"
                onClick={handleToggleRecording}
                disabled={parsing || saving}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  recording
                    ? "bg-red-600 text-white hover:bg-red-700"
                    : "bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                }`}
              >
                {recording ? (
                  <>
                    <MicOff className="h-4 w-4" />
                    <span>Stop</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" />
                    <span>Start Speaking</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {speechNotice && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
              {speechNotice}
            </div>
          )}

          {/* Editable Transcript */}
          <div className="space-y-1.5">
            <label
              htmlFor="voice-transcript"
              className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
            >
              Transcript (editable)
            </label>
            <textarea
              id="voice-transcript"
              rows={3}
              value={transcript}
              onChange={(e) => {
                if (recording || shouldKeepListeningRef.current) {
                  stopRecording();
                }
                setTranscript(e.target.value);
                committedTranscriptRef.current = e.target.value;
                sessionFinalRef.current = "";
                sessionInterimRef.current = "";
                transcriptRef.current = e.target.value;
              }}
              placeholder='Speak a command ("Add client...") or ask a question ("Which quotations are pending?")'
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {parseError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300"
            >
              {parseError}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleParse}
              disabled={parsing || saving || transcript.trim().length < 2}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {parsing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              <span>{parsing ? "Thinking..." : "Parse / Ask"}</span>
            </button>
          </div>

          {/* Ask CRM Result */}
          {questionResult && (
            <div className="space-y-4 pt-4 border-t border-zinc-200 dark:border-zinc-800">
              {questionResult.status === "ambiguous_client" ? (
                <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-3">
                  <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                    Which client did you mean?
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(questionResult.candidates || []).map((cand) => (
                      <button
                        key={cand.id}
                        type="button"
                        disabled={parsing}
                        onClick={() =>
                          runParse(transcript, {
                            autoSaveIfCertain: false,
                            selectedClientId: cand.id,
                            intentOverride: questionResult.intent,
                          })
                        }
                        className="rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-amber-100 dark:hover:bg-amber-900/40 cursor-pointer"
                      >
                        {cand.name}
                        {cand.company ? ` (${cand.company})` : ""}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 p-4 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    CRM Answer
                  </p>
                  <p className="text-sm text-zinc-900 dark:text-zinc-100 whitespace-pre-wrap">
                    {questionResult.answer}
                  </p>

                  {questionResult.sources?.length > 0 && (
                    <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Sources
                      </p>
                      <ul className="space-y-1">
                        {questionResult.sources.map((src) => (
                          <li key={src.id}>
                            <Link
                              href={src.href}
                              onClick={onClose}
                              className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors"
                            >
                              <span className="font-medium text-indigo-600 dark:text-indigo-400 truncate">
                                {src.title}
                              </span>
                              {src.subtitle && (
                                <span className="text-zinc-500 dark:text-zinc-400 shrink-0">
                                  {src.subtitle}
                                </span>
                              )}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Editable Preview */}
          {preview && (
            <div className="space-y-5 pt-4 border-t border-zinc-200 dark:border-zinc-800">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Review &amp; Edit Before Saving
              </h3>

              {/* Client Matching */}
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Client
                  </span>
                  <span className="rounded-full bg-zinc-200 dark:bg-zinc-800 px-2.5 py-0.5 text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                    {preview.createNewClientRequested
                      ? "New client requested"
                      : preview.matchStatus === "single"
                      ? "1 clear match"
                      : preview.matchStatus === "similar"
                      ? "Similar client found — please choose"
                      : preview.matchStatus === "multiple"
                      ? "Multiple matches — please choose"
                      : "No match found"}
                  </span>
                </div>

                {(preview.matchStatus === "multiple" ||
                  preview.matchStatus === "similar") &&
                  preview.candidates.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {preview.candidates.map((cand) => (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() =>
                            setPreview((prev) => ({
                              ...prev,
                              clientMode: "existing",
                              clientId: cand.id,
                            }))
                          }
                          className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                            preview.clientMode === "existing" &&
                            preview.clientId === cand.id
                              ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                              : "border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300"
                          }`}
                        >
                          {cand.name}
                          {cand.company ? ` (${cand.company})` : ""}
                        </button>
                      ))}
                    </div>
                  )}

                <div className="flex flex-wrap gap-2">
                  {[
                    { id: "existing", label: "Existing Client" },
                    { id: "new", label: "Create New Client" },
                    { id: "none", label: "No Client (tasks only)" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setPreview((prev) => ({ ...prev, clientMode: opt.id }))
                      }
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                        preview.clientMode === opt.id
                          ? "bg-indigo-600 text-white"
                          : "bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {preview.clientMode === "existing" && (
                  <select
                    value={preview.clientId}
                    onChange={(e) =>
                      setPreview((prev) => ({
                        ...prev,
                        clientId: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                  >
                    <option value="">Select a client...</option>
                    {preview.clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.company ? ` (${c.company})` : ""}
                      </option>
                    ))}
                  </select>
                )}

                {preview.clientMode === "new" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={preview.newClientName}
                      onChange={(e) =>
                        setPreview((prev) => ({
                          ...prev,
                          newClientName: e.target.value,
                        }))
                      }
                      placeholder="New client name *"
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                    />
                    <input
                      type="text"
                      value={preview.newClientCompany}
                      onChange={(e) =>
                        setPreview((prev) => ({
                          ...prev,
                          newClientCompany: e.target.value,
                        }))
                      }
                      placeholder="Company (optional)"
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                    />
                    <input
                      type="tel"
                      value={preview.newClientPhone}
                      onChange={(e) =>
                        setPreview((prev) => ({
                          ...prev,
                          newClientPhone: e.target.value,
                        }))
                      }
                      placeholder="Phone (optional)"
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                    />
                    <input
                      type="email"
                      value={preview.newClientEmail}
                      onChange={(e) =>
                        setPreview((prev) => ({
                          ...prev,
                          newClientEmail: e.target.value,
                        }))
                      }
                      placeholder="Email (optional)"
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                )}
              </div>

              {/* Interaction Preview */}
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
                <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preview.interaction.include}
                    onChange={(e) =>
                      setPreview((prev) => ({
                        ...prev,
                        interaction: {
                          ...prev.interaction,
                          include: e.target.checked,
                        },
                      }))
                    }
                    className="rounded border-zinc-300 text-indigo-600"
                  />
                  <span>Interaction</span>
                </label>

                {preview.interaction.include && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={preview.interaction.type}
                        onChange={(e) =>
                          setPreview((prev) => ({
                            ...prev,
                            interaction: {
                              ...prev.interaction,
                              type: e.target.value,
                            },
                          }))
                        }
                        className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                      >
                        <option value="call">Call</option>
                        <option value="meeting">Meeting</option>
                        <option value="message">Message</option>
                        <option value="note">Note</option>
                        <option value="requirement">Requirement</option>
                        <option value="update">Update</option>
                      </select>

                      <input
                        type="datetime-local"
                        value={preview.interaction.occurredAt}
                        onChange={(e) =>
                          setPreview((prev) => ({
                            ...prev,
                            interaction: {
                              ...prev.interaction,
                              occurredAt: e.target.value,
                            },
                          }))
                        }
                        className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                      />
                    </div>

                    <input
                      type="text"
                      value={preview.interaction.title}
                      onChange={(e) =>
                        setPreview((prev) => ({
                          ...prev,
                          interaction: {
                            ...prev.interaction,
                            title: e.target.value,
                          },
                        }))
                      }
                      placeholder="Interaction title"
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                    />

                    <textarea
                      rows={2}
                      value={preview.interaction.details}
                      onChange={(e) =>
                        setPreview((prev) => ({
                          ...prev,
                          interaction: {
                            ...prev.interaction,
                            details: e.target.value,
                          },
                        }))
                      }
                      placeholder="Details..."
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                    />

                    <textarea
                      rows={2}
                      value={preview.interaction.requirementsText}
                      onChange={(e) =>
                        setPreview((prev) => ({
                          ...prev,
                          interaction: {
                            ...prev.interaction,
                            requirementsText: e.target.value,
                          },
                        }))
                      }
                      placeholder="Requirements (one per line)"
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                    />
                  </div>
                )}
              </div>

              {/* Tasks Preview */}
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Tasks ({preview.tasks.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPreview((prev) => ({
                        ...prev,
                        tasks: [
                          ...prev.tasks,
                          {
                            key: `vt-manual-${Date.now()}`,
                            title: "",
                            type: "task",
                            dueDate: "",
                            dueTime: "",
                            reminderAt: "",
                            priority: "medium",
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Task
                  </button>
                </div>

                {preview.tasks.length === 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    No tasks extracted.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {preview.tasks.map((task, idx) => (
                      <div
                        key={task.key}
                        className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 p-3 space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={task.title}
                            onChange={(e) =>
                              setPreview((prev) => ({
                                ...prev,
                                tasks: prev.tasks.map((t, i) =>
                                  i === idx
                                    ? { ...t, title: e.target.value }
                                    : t
                                ),
                              }))
                            }
                            placeholder="Task title"
                            className="flex-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-sm"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setPreview((prev) => ({
                                ...prev,
                                tasks: prev.tasks.filter((_, i) => i !== idx),
                              }))
                            }
                            className="p-1.5 text-zinc-400 hover:text-red-600 cursor-pointer"
                            aria-label="Remove task"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select
                            value={task.type}
                            onChange={(e) =>
                              setPreview((prev) => ({
                                ...prev,
                                tasks: prev.tasks.map((t, i) =>
                                  i === idx ? { ...t, type: e.target.value } : t
                                ),
                              }))
                            }
                            className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs"
                          >
                            <option value="task">Task</option>
                            <option value="follow_up">Follow-up</option>
                            <option value="commitment">Commitment</option>
                          </select>

                          <select
                            value={task.priority}
                            onChange={(e) =>
                              setPreview((prev) => ({
                                ...prev,
                                tasks: prev.tasks.map((t, i) =>
                                  i === idx
                                    ? { ...t, priority: e.target.value }
                                    : t
                                ),
                              }))
                            }
                            className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs"
                          >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div className="space-y-1">
                            <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                              Due Date (IST)
                            </span>
                            <input
                              type="date"
                              value={task.dueDate}
                              onChange={(e) =>
                                setPreview((prev) => ({
                                  ...prev,
                                  tasks: prev.tasks.map((t, i) =>
                                    i === idx
                                      ? { ...t, dueDate: e.target.value }
                                      : t
                                  ),
                                }))
                              }
                              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs"
                            />
                          </div>

                          <div className="space-y-1">
                            <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                              Time (IST, optional)
                            </span>
                            <input
                              type="time"
                              value={task.dueTime}
                              onChange={(e) =>
                                setPreview((prev) => ({
                                  ...prev,
                                  tasks: prev.tasks.map((t, i) =>
                                    i === idx
                                      ? { ...t, dueTime: e.target.value }
                                      : t
                                  ),
                                }))
                              }
                              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs"
                            />
                          </div>

                          <div className="space-y-1">
                            <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                              Reminder (IST, optional)
                            </span>
                            <input
                              type="datetime-local"
                              value={task.reminderAt}
                              onChange={(e) =>
                                setPreview((prev) => ({
                                  ...prev,
                                  tasks: prev.tasks.map((t, i) =>
                                    i === idx
                                      ? { ...t, reminderAt: e.target.value }
                                      : t
                                  ),
                                }))
                              }
                              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Quotation Preview */}
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
                <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preview.quotation.include}
                    onChange={(e) =>
                      setPreview((prev) => ({
                        ...prev,
                        quotation: {
                          ...prev.quotation,
                          include: e.target.checked,
                        },
                      }))
                    }
                    className="rounded border-zinc-300 text-indigo-600"
                  />
                  <span>Quotation</span>
                </label>

                {preview.quotation.include && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={preview.quotation.title}
                      onChange={(e) =>
                        setPreview((prev) => ({
                          ...prev,
                          quotation: {
                            ...prev.quotation,
                            title: e.target.value,
                          },
                        }))
                      }
                      placeholder="Quotation title"
                      className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={preview.quotation.amount}
                      onChange={(e) =>
                        setPreview((prev) => ({
                          ...prev,
                          quotation: {
                            ...prev.quotation,
                            amount: e.target.value,
                          },
                        }))
                      }
                      placeholder="Amount (INR)"
                      className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                    />
                    <select
                      value={preview.quotation.status}
                      onChange={(e) =>
                        setPreview((prev) => ({
                          ...prev,
                          quotation: {
                            ...prev.quotation,
                            status: e.target.value,
                          },
                        }))
                      }
                      className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                    >
                      <option value="draft">Draft</option>
                      <option value="sent">Sent</option>
                      <option value="accepted">Accepted</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                )}
              </div>

              {duplicateWarning && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 space-y-3"
                >
                  <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                    Possible duplicate detected
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-xs text-amber-800 dark:text-amber-300">
                    {duplicateWarning.messages.map((msg, i) => (
                      <li key={`dup-${i}`}>{msg}</li>
                    ))}
                  </ul>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setDuplicateWarning(null)}
                      disabled={saving}
                      className="rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmSave(true)}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-60 cursor-pointer"
                    >
                      {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>Save anyway</span>
                    </button>
                  </div>
                </div>
              )}

              {saveError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300"
                >
                  {saveError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setPreview(null);
                    setDuplicateWarning(null);
                  }}
                  disabled={saving}
                  className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 disabled:opacity-50 cursor-pointer"
                >
                  Discard Preview
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmSave(false)}
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{saving ? "Saving..." : "Confirm & Save"}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

export default VoicePanel;
