"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Pencil,
  Trash2,
  Building2,
  Mail,
  Phone,
  MapPin,
  Tag,
  FileText,
  Clock,
  FolderKanban,
  Plus,
  ListChecks,
  IndianRupee,
  Mic,
  Calendar,
  Bell,
  Sparkles,
  Loader2,
  RefreshCw,
  Share2,
  Copy,
  Check,
} from "lucide-react";
import ShareSummaryModal, {
  copyTextToClipboard,
  formatSummaryPlainText,
} from "@/components/clients/ShareSummaryModal";
import ClientStatusBadge from "@/components/clients/ClientStatusBadge";
import ClientFormModal from "@/components/clients/ClientFormModal";
import DeleteClientDialog from "@/components/clients/DeleteClientDialog";
import InteractionFormModal from "@/components/clients/InteractionFormModal";
import QuotationFormModal from "@/components/clients/QuotationFormModal";
import TaskFormModal from "@/components/tasks/TaskFormModal";
import { isTaskOverdue } from "@/lib/tasks-utils";
import { deleteInteractionAction } from "@/app/actions/interactions";
import {
  deleteQuotationAction,
  updateQuotationStatusAction,
} from "@/app/actions/quotations";
import {
  deleteTaskAction,
  updateTaskStatusAction,
} from "@/app/actions/tasks";
import { generateClientSummaryAction } from "@/app/actions/client-memory";
import {
  formatISTDate,
  formatISTDateTime,
  formatISTDueDate,
  getISTDateKey,
  formatINR,
} from "@/lib/dates";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "history", label: "History" },
  { id: "requirements", label: "Requirements" },
  { id: "quotations", label: "Quotations" },
  { id: "tasks", label: "Tasks" },
];

const TASK_TYPE_LABELS = {
  task: "Task",
  follow_up: "Follow-up",
  commitment: "Commitment",
};

const TASK_PRIORITY_STYLES = {
  high: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900/60",
  medium:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60",
  low: "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700",
};

const TASK_STATUS_STYLES = {
  pending:
    "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  in_progress:
    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900/60",
  completed:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60",
};

const INTERACTION_TYPE_STYLES = {
  call: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900/60",
  meeting:
    "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-900/60",
  message:
    "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-900/60",
  note: "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  requirement:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60",
  update:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60",
};

const QUOTATION_STATUS_STYLES = {
  draft:
    "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  sent: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900/60",
  accepted:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60",
  rejected:
    "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900/60",
};

const VALID_PROFILE_TABS = new Set([
  "overview",
  "history",
  "requirements",
  "quotations",
  "tasks",
]);

export default function ClientProfileView({
  client,
  interactions = [],
  quotations = [],
  tasks = [],
  initialNowIso = "",
  initialTab = "overview",
  isAiSummaryOutdated = false,
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState(
    VALID_PROFILE_TABS.has(initialTab) ? initialTab : "overview"
  );
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // History filters & modal state
  const [typeFilter, setTypeFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [interactionModalOpen, setInteractionModalOpen] = useState(false);
  const [editingInteraction, setEditingInteraction] = useState(null);
  const [busyInteractionId, setBusyInteractionId] = useState(null);

  // Quotations modal & action state
  const [quotationModalOpen, setQuotationModalOpen] = useState(false);
  const [editingQuotation, setEditingQuotation] = useState(null);
  const [busyQuotationId, setBusyQuotationId] = useState(null);

  // Tasks modal & action state
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [busyTaskId, setBusyTaskId] = useState(null);
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [summaryError, setSummaryError] = useState("");
  const [summarySuccess, setSummarySuccess] = useState("");
  const [aiSummary, setAiSummary] = useState(client.aiSummary);
  const [summaryOutdated, setSummaryOutdated] = useState(isAiSummaryOutdated);
  const [shareSummaryOpen, setShareSummaryOpen] = useState(false);
  const [emailMenuOpen, setEmailMenuOpen] = useState(false);
  const [summaryCopied, setSummaryCopied] = useState(false);
  const emailMenuRef = useRef(null);

  useEffect(() => {
    if (!emailMenuOpen) return;
    function handleOutside(e) {
      if (emailMenuRef.current && !emailMenuRef.current.contains(e.target)) {
        setEmailMenuOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === "Escape") setEmailMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [emailMenuOpen]);
  const [actionError, setActionError] = useState("");

  const nowMs = useMemo(
    () => (initialNowIso ? new Date(initialNowIso).getTime() : 0),
    [initialNowIso]
  );

  const lastInteraction = interactions[0] || null;
  const lastQuotation = quotations[0] || null;

  const openCommitments = useMemo(
    () =>
      tasks.filter(
        (t) => t.status !== "completed" && t.type === "commitment"
      ),
    [tasks]
  );

  const pendingFollowUps = useMemo(
    () =>
      tasks.filter(
        (t) => t.status !== "completed" && t.type === "follow_up"
      ),
    [tasks]
  );

  // Filtered & date-grouped interactions (Asia/Kolkata, newest first)
  const groupedHistory = useMemo(() => {
    const filtered = interactions.filter((item) => {
      if (typeFilter && item.type !== typeFilter) return false;
      const dateKey = getISTDateKey(item.occurredAt);
      if (fromDate && dateKey && dateKey < fromDate) return false;
      if (toDate && dateKey && dateKey > toDate) return false;
      return true;
    });

    const groups = [];
    const byKey = new Map();

    for (const item of filtered) {
      const key = getISTDateKey(item.occurredAt) || "unknown";
      if (!byKey.has(key)) {
        const group = {
          dateKey: key,
          label: item.occurredAt ? formatISTDate(item.occurredAt) : "Unknown Date",
          items: [],
        };
        byKey.set(key, group);
        groups.push(group);
      }
      byKey.get(key).items.push(item);
    }

    return groups;
  }, [interactions, typeFilter, fromDate, toDate]);

  // All requirements aggregated from interactions (newest first)
  const allRequirements = useMemo(() => {
    const list = [];
    for (const item of interactions) {
      if (!Array.isArray(item.requirements)) continue;
      for (const reqText of item.requirements) {
        if (reqText && reqText.trim()) {
          list.push({
            id: `${item.id}-${list.length}`,
            text: reqText,
            occurredAt: item.occurredAt,
            interactionTitle: item.title,
            interactionType: item.type,
          });
        }
      }
    }
    return list;
  }, [interactions]);

  function openAddInteraction() {
    setEditingInteraction(null);
    setInteractionModalOpen(true);
  }

  function openEditInteraction(item) {
    setEditingInteraction(item);
    setInteractionModalOpen(true);
  }

  async function handleDeleteInteraction(id) {
    setActionError("");
    setBusyInteractionId(id);
    try {
      const res = await deleteInteractionAction(id);
      if (res?.error) {
        setActionError(res.error);
      } else {
        router.refresh();
      }
    } catch {
      setActionError("Unable to delete interaction.");
    } finally {
      setBusyInteractionId(null);
    }
  }

  function openAddQuotation() {
    setEditingQuotation(null);
    setQuotationModalOpen(true);
  }

  function openEditQuotation(q) {
    setEditingQuotation(q);
    setQuotationModalOpen(true);
  }

  async function handleStatusChange(quotationId, nextStatus) {
    setActionError("");
    setBusyQuotationId(quotationId);
    try {
      const res = await updateQuotationStatusAction(quotationId, nextStatus);
      if (res?.error) {
        setActionError(res.error);
      } else {
        router.refresh();
      }
    } catch {
      setActionError("Unable to update quotation status.");
    } finally {
      setBusyQuotationId(null);
    }
  }

  async function handleDeleteQuotation(id) {
    setActionError("");
    setBusyQuotationId(id);
    try {
      const res = await deleteQuotationAction(id);
      if (res?.error) {
        setActionError(res.error);
      } else {
        router.refresh();
      }
    } catch {
      setActionError("Unable to delete quotation.");
    } finally {
      setBusyQuotationId(null);
    }
  }

  function openAddTask() {
    setEditingTask(null);
    setTaskModalOpen(true);
  }

  function openEditTask(task) {
    setEditingTask(task);
    setTaskModalOpen(true);
  }

  async function handleTaskStatusChange(taskId, nextStatus) {
    setActionError("");
    setBusyTaskId(taskId);
    try {
      const res = await updateTaskStatusAction(taskId, nextStatus);
      if (res?.error) {
        setActionError(res.error);
      } else {
        router.refresh();
      }
    } catch {
      setActionError("Unable to update task status.");
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleDeleteTask(taskId) {
    setActionError("");
    setBusyTaskId(taskId);
    try {
      const res = await deleteTaskAction(taskId);
      if (res?.error) {
        setActionError(res.error);
      } else {
        router.refresh();
      }
    } catch {
      setActionError("Unable to delete task.");
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleGenerateSummary() {
    if (generatingSummary) return;
    setSummaryError("");
    setSummarySuccess("");
    setGeneratingSummary(true);
    try {
      const res = await generateClientSummaryAction(client.id);
      if (res?.error) {
        setSummaryError(res.error);
      } else if (res?.aiSummary) {
        setAiSummary(res.aiSummary);
        setSummaryOutdated(false);
        setSummarySuccess("AI summary updated.");
        router.refresh();
      } else {
        setSummaryError("Summary could not be saved. Please try again.");
      }
    } catch {
      setSummaryError("Unable to generate AI summary right now.");
    } finally {
      setGeneratingSummary(false);
    }
  }

  async function handleShareSummary() {
    if (!aiSummary) return;
    const plainText = formatSummaryPlainText(client, aiSummary);

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `${client.name} — Client Summary`,
          text: plainText,
        });
        return;
      } catch (err) {
        if (err?.name === "AbortError") {
          return;
        }
      }
    }

    setShareSummaryOpen(true);
  }

  async function handleCopySummary() {
    if (!aiSummary) return;
    setSummaryError("");
    setSummarySuccess("");
    const plainText = formatSummaryPlainText(client, aiSummary);
    try {
      await copyTextToClipboard(plainText);
      setSummaryCopied(true);
      setTimeout(() => setSummaryCopied(false), 2000);
    } catch {
      setSummaryError("Could not copy summary. Please try again.");
    }
  }

  async function handleEmailSummary(provider) {
    if (!aiSummary) return;
    setSummaryError("");
    setSummarySuccess("");
    setEmailMenuOpen(false);

    const to = client.email ? client.email.trim() : "";
    const subject = `${client.name} — Summary`;
    const body = formatSummaryPlainText(client, aiSummary);

    const url =
      provider === "gmail"
        ? `https://mail.google.com/mail/?view=cm&fs=1${
            to ? `&to=${encodeURIComponent(to)}` : ""
          }&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
        : `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(
            subject
          )}&body=${encodeURIComponent(body)}`;

    if (url.length > 2000) {
      try {
        await copyTextToClipboard(body);
        setSummarySuccess(
          "The summary is too long for an email link, so it has been copied to your clipboard. Open your email and paste it."
        );
      } catch {
        setSummaryError(
          "The summary is too long for an email link and could not be copied automatically."
        );
      }
      return;
    }

    if (provider === "gmail") {
      window.open(url, "_blank", "noopener,noreferrer");
      setSummarySuccess("Opened Gmail. Review and send the email there.");
    } else {
      window.location.href = url;
    }
  }

  return (
    <div className="space-y-6">
      {/* Back link */}
      <div>
        <Link
          href="/clients"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Clients</span>
        </Link>
      </div>

      {/* Header Card */}
      <div className="glass rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                {client.name}
              </h2>
              <ClientStatusBadge status={client.status} />
            </div>
            {client.company && (
              <p className="flex items-center gap-1.5 text-sm text-zinc-600 dark:text-zinc-300">
                <Building2 className="h-4 w-4 text-zinc-400" />
                <span>{client.company}</span>
              </p>
            )}
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Added {formatISTDate(client.createdAt)} · Updated{" "}
              {formatISTDate(client.updatedAt)} (IST)
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3.5 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 cursor-pointer"
            >
              <Pencil className="h-4 w-4" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2 text-sm font-medium text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/70 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-6 flex flex-wrap gap-1 border-t border-zinc-200 dark:border-zinc-800 pt-4">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const count =
              tab.id === "history"
                ? interactions.length
                : tab.id === "requirements"
                ? allRequirements.length
                : tab.id === "quotations"
                ? quotations.length
                : tab.id === "tasks"
                ? tasks.length
                : null;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActionError("");
                  setActiveTab(tab.id);
                }}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? "bg-indigo-600 text-white"
                    : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                }`}
              >
                <span>{tab.label}</span>
                {count !== null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none ${
                      isActive
                        ? "bg-indigo-500 text-white"
                        : "bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          {actionError}
        </div>
      )}

      {/* TAB: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* Current Status Card */}
          <div className="glass glass-hover rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Current Status
              </h3>
              <button
                type="button"
                onClick={() => setActiveTab("tasks")}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                View Tasks
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-sm">
              <div className="rounded-lg border border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 p-3.5 space-y-1">
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Project Status
                </p>
                <p className="font-medium text-zinc-900 dark:text-zinc-100">
                  {client.projectStatus || "Not set"}
                </p>
              </div>

              <div className="rounded-lg border border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 p-3.5 space-y-1">
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Last Interaction
                </p>
                <p className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                  {lastInteraction ? lastInteraction.title : "None"}
                </p>
                {lastInteraction && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {formatISTDate(lastInteraction.occurredAt)}
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 p-3.5 space-y-1">
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Last Quotation
                </p>
                <p className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                  {lastQuotation
                    ? `${formatINR(lastQuotation.amount)} (${lastQuotation.status})`
                    : "None"}
                </p>
                {lastQuotation && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {lastQuotation.title}
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 p-3.5 space-y-1">
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Open Commitments
                </p>
                <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                  {openCommitments.length}
                </p>
                {openCommitments[0] && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    Next: {openCommitments[0].title}
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 p-3.5 space-y-1">
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Pending Follow-ups
                </p>
                <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                  {pendingFollowUps.length}
                </p>
                {pendingFollowUps[0] && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    Next: {pendingFollowUps[0].title}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* AI Summary Card */}
          <div className="glass glass-hover rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    AI Summary
                  </h3>
                  {summaryOutdated && (
                    <span className="inline-flex items-center rounded-full border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                      Outdated - regenerate
                    </span>
                  )}
                </div>
                {aiSummary?.generatedAt && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Generated {formatISTDateTime(aiSummary.generatedAt)}{" "}
                    (IST)
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto max-w-full">
                {aiSummary && !generatingSummary && (
                  <>
                    <button
                      type="button"
                      onClick={handleShareSummary}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>Share</span>
                    </button>

                    <div ref={emailMenuRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setEmailMenuOpen((v) => !v)}
                        aria-expanded={emailMenuOpen}
                        aria-haspopup="menu"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        <span>Email</span>
                      </button>

                      {emailMenuOpen && (
                        <div
                          role="menu"
                          className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-40 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white/95 dark:bg-zinc-900/95 p-1 shadow-lg z-30"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => handleEmailSummary("gmail")}
                            className="w-full text-left rounded-md px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                          >
                            Gmail
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => handleEmailSummary("mailto")}
                            className="w-full text-left rounded-md px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                          >
                            Mail app
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleCopySummary}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      {summaryCopied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{summaryCopied ? "Copied" : "Copy"}</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleGenerateSummary}
                  disabled={generatingSummary}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                >
                  {generatingSummary ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : aiSummary ? (
                    <RefreshCw className="h-3.5 w-3.5" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {generatingSummary
                      ? "Generating..."
                      : aiSummary
                      ? "Regenerate summary"
                      : "Generate summary"}
                  </span>
                </button>
              </div>
            </div>

            {summarySuccess && (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 text-sm text-emerald-700 dark:text-emerald-300"
              >
                {summarySuccess}
              </div>
            )}

            {summaryError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300"
              >
                {summaryError}
              </div>
            )}

            {generatingSummary ? (
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 p-6 flex items-center justify-center gap-2.5 text-sm text-zinc-600 dark:text-zinc-300">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600 dark:text-indigo-400" />
                <span>Generating AI summary...</span>
              </div>
            ) : !aiSummary ? (
              <div className="rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 p-6 text-center">
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  No AI summary generated yet. Click{" "}
                  <span className="font-medium text-zinc-700 dark:text-zinc-200">
                    Generate summary
                  </span>{" "}
                  to synthesize discussions, requirements, commitments, and next
                  steps.
                </p>
              </div>
            ) : (
              <div className="space-y-4 text-sm">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="rounded-lg border border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 p-3.5 space-y-1">
                    <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      Project Status
                    </p>
                    <p className="text-zinc-900 dark:text-zinc-100">
                      {aiSummary.content.projectStatus || "Not available"}
                    </p>
                  </div>

                  <div className="rounded-lg border border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 p-3.5 space-y-1">
                    <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      Next Recommended Action
                    </p>
                    <p className="text-zinc-900 dark:text-zinc-100">
                      {aiSummary.content.nextRecommendedAction ||
                        "Not available"}
                    </p>
                  </div>

                  <div className="rounded-lg border border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 p-3.5 space-y-1">
                    <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      Last Quotation
                    </p>
                    <p className="text-zinc-900 dark:text-zinc-100">
                      {aiSummary.content.lastQuotation || "Not available"}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-lg border border-zinc-100 dark:border-zinc-800 p-3.5 space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Previous Discussions
                    </p>
                    {aiSummary.content.previousDiscussions.length > 0 ? (
                      <ul className="list-disc list-inside space-y-1 text-zinc-700 dark:text-zinc-300">
                        {aiSummary.content.previousDiscussions.map(
                          (item, idx) => (
                            <li key={`disc-${idx}`}>{item}</li>
                          )
                        )}
                      </ul>
                    ) : (
                      <p className="text-zinc-500 dark:text-zinc-400">
                        Not available
                      </p>
                    )}
                  </div>

                  <div className="rounded-lg border border-zinc-100 dark:border-zinc-800 p-3.5 space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Requirements
                    </p>
                    {aiSummary.content.requirements.length > 0 ? (
                      <ul className="list-disc list-inside space-y-1 text-zinc-700 dark:text-zinc-300">
                        {aiSummary.content.requirements.map(
                          (item, idx) => (
                            <li key={`req-${idx}`}>{item}</li>
                          )
                        )}
                      </ul>
                    ) : (
                      <p className="text-zinc-500 dark:text-zinc-400">
                        Not available
                      </p>
                    )}
                  </div>

                  <div className="rounded-lg border border-zinc-100 dark:border-zinc-800 p-3.5 space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Pending Commitments
                    </p>
                    {aiSummary.content.pendingCommitments.length > 0 ? (
                      <ul className="list-disc list-inside space-y-1 text-zinc-700 dark:text-zinc-300">
                        {aiSummary.content.pendingCommitments.map(
                          (item, idx) => (
                            <li key={`comm-${idx}`}>{item}</li>
                          )
                        )}
                      </ul>
                    ) : (
                      <p className="text-zinc-500 dark:text-zinc-400">
                        Not available
                      </p>
                    )}
                  </div>

                  <div className="rounded-lg border border-zinc-100 dark:border-zinc-800 p-3.5 space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Previous Meetings
                    </p>
                    {aiSummary.content.previousMeetings.length > 0 ? (
                      <ul className="list-disc list-inside space-y-1 text-zinc-700 dark:text-zinc-300">
                        {aiSummary.content.previousMeetings.map(
                          (item, idx) => (
                            <li key={`meet-${idx}`}>{item}</li>
                          )
                        )}
                      </ul>
                    ) : (
                      <p className="text-zinc-500 dark:text-zinc-400">
                        Not available
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Last Interaction & Last Quotation */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="glass glass-hover rounded-xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <Clock className="h-4 w-4" />
                  Last Interaction
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab("history")}
                  className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  View History
                </button>
              </div>

              {lastInteraction ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${
                        INTERACTION_TYPE_STYLES[lastInteraction.type] ||
                        INTERACTION_TYPE_STYLES.note
                      }`}
                    >
                      {lastInteraction.type}
                    </span>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      {formatISTDateTime(lastInteraction.occurredAt)}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {lastInteraction.title}
                  </p>
                  {lastInteraction.details && (
                    <p className="text-sm text-zinc-600 dark:text-zinc-300 line-clamp-2">
                      {lastInteraction.details}
                    </p>
                  )}
                </div>
              ) : (
                <div className="pt-1 space-y-2">
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    No interactions logged yet.
                  </p>
                  <button
                    type="button"
                    onClick={openAddInteraction}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Log first interaction
                  </button>
                </div>
              )}
            </div>

            <div className="glass glass-hover rounded-xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <IndianRupee className="h-4 w-4" />
                  Last Quotation
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab("quotations")}
                  className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  View Quotations
                </button>
              </div>

              {lastQuotation ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                      {formatINR(lastQuotation.amount)}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
                        QUOTATION_STATUS_STYLES[lastQuotation.status] ||
                        QUOTATION_STATUS_STYLES.draft
                      }`}
                    >
                      {lastQuotation.status}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {lastQuotation.title}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {lastQuotation.sentAt
                      ? `Sent ${formatISTDate(lastQuotation.sentAt)}`
                      : `Created ${formatISTDate(lastQuotation.createdAt)}`}
                  </p>
                </div>
              ) : (
                <div className="pt-1 space-y-2">
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    No quotations created yet.
                  </p>
                  <button
                    type="button"
                    onClick={openAddQuotation}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add first quotation
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Client Details Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <div className="glass glass-hover rounded-xl p-6 space-y-4">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Client Details
                </h3>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="space-y-1">
                    <dt className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      <Mail className="h-3.5 w-3.5" />
                      Email
                    </dt>
                    <dd className="text-zinc-900 dark:text-zinc-100 break-all">
                      {client.email || "—"}
                    </dd>
                  </div>

                  <div className="space-y-1">
                    <dt className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      <Phone className="h-3.5 w-3.5" />
                      Phone
                    </dt>
                    <dd className="text-zinc-900 dark:text-zinc-100">
                      {client.phone || "—"}
                    </dd>
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <dt className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      <MapPin className="h-3.5 w-3.5" />
                      Address
                    </dt>
                    <dd className="text-zinc-900 dark:text-zinc-100">
                      {client.address || "—"}
                    </dd>
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <dt className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      <FolderKanban className="h-3.5 w-3.5" />
                      Project Status
                    </dt>
                    <dd className="text-zinc-900 dark:text-zinc-100">
                      {client.projectStatus || "—"}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="glass glass-hover rounded-xl p-6 space-y-3">
                <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <FileText className="h-4 w-4" />
                  Notes
                </h3>
                <p className="text-sm text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap">
                  {client.notes || "No notes recorded yet."}
                </p>
              </div>
            </div>

            <div className="space-y-6">
              <div className="glass glass-hover rounded-xl p-6 space-y-3">
                <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <Tag className="h-4 w-4" />
                  Aliases
                </h3>
                {client.aliases.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {client.aliases.map((alias) => (
                      <span
                        key={alias}
                        className="inline-flex items-center rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-200"
                      >
                        {alias}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    No aliases added.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: HISTORY */}
      {activeTab === "history" && (
        <div className="space-y-6">
          <div className="glass flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-xl p-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                aria-label="Filter by interaction type"
                className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:border-indigo-500 focus:outline-none"
              >
                <option value="">All types</option>
                <option value="call">Call</option>
                <option value="meeting">Meeting</option>
                <option value="message">Message</option>
                <option value="note">Note</option>
                <option value="requirement">Requirement</option>
                <option value="update">Update</option>
              </select>

              <div className="flex items-center gap-2 text-sm">
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  aria-label="From date (IST)"
                  className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:border-indigo-500 focus:outline-none"
                />
                <span className="text-zinc-400">to</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  aria-label="To date (IST)"
                  className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {(typeFilter || fromDate || toDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter("");
                    setFromDate("");
                    setToDate("");
                  }}
                  className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 underline cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={openAddInteraction}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 cursor-pointer self-start lg:self-auto"
            >
              <Plus className="h-4 w-4" />
              <span>Add Interaction</span>
            </button>
          </div>

          {groupedHistory.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/60 p-10 text-center space-y-2">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                {interactions.length === 0
                  ? "No interactions recorded yet"
                  : "No interactions match your filters"}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Log calls, meetings, messages, notes, or requirements for{" "}
                {client.name}.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {groupedHistory.map((group) => (
                <div key={group.dateKey} className="space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-1">
                    {group.label} (IST)
                  </h4>

                  <div className="space-y-3">
                    {group.items.map((item) => (
                      <div
                        key={item.id}
                        className="glass glass-hover rounded-xl p-5 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
                                  INTERACTION_TYPE_STYLES[item.type] ||
                                  INTERACTION_TYPE_STYLES.note
                                }`}
                              >
                                {item.type}
                              </span>
                              {item.source === "voice" && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                                  <Mic className="h-3 w-3" />
                                  Voice
                                </span>
                              )}
                              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                {formatISTDateTime(item.occurredAt)}
                              </span>
                            </div>
                            <h5 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                              {item.title}
                            </h5>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditInteraction(item)}
                              disabled={busyInteractionId === item.id}
                              className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                              aria-label={`Edit ${item.title}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteInteraction(item.id)}
                              disabled={busyInteractionId === item.id}
                              className="p-1.5 rounded-md text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:text-zinc-400 dark:hover:text-red-400 dark:hover:bg-red-950/40 cursor-pointer"
                              aria-label={`Delete ${item.title}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {item.details && (
                          <p className="text-sm text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap">
                            {item.details}
                          </p>
                        )}

                        {item.requirements?.length > 0 && (
                          <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800">
                            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                              Requirements discussed:
                            </p>
                            <ul className="list-disc list-inside space-y-1 text-sm text-zinc-700 dark:text-zinc-300">
                              {item.requirements.map((req, idx) => (
                                <li key={`${item.id}-req-${idx}`}>{req}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: REQUIREMENTS */}
      {activeTab === "requirements" && (
        <div className="glass rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                <ListChecks className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                Client Requirements
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                All requirements captured across {client.name}&apos;s
                interactions, with the date each was discussed (IST).
              </p>
            </div>
            <button
              type="button"
              onClick={openAddInteraction}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 cursor-pointer self-start sm:self-auto"
            >
              <Plus className="h-3.5 w-3.5" />
              Log Interaction
            </button>
          </div>

          {allRequirements.length === 0 ? (
            <div className="rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                No requirements recorded yet
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Add requirements when logging an interaction in the History tab.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {allRequirements.map((req) => (
                <li
                  key={req.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {req.text}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      From{" "}
                      <span className="capitalize">{req.interactionType}</span>
                      : {req.interactionTitle}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 shrink-0">
                    {formatISTDate(req.occurredAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* TAB: QUOTATIONS */}
      {activeTab === "quotations" && (
        <div className="space-y-4">
          <div className="glass flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl p-4">
            <div>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Quotations
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Track proposals and amounts in INR (₹)
              </p>
            </div>
            <button
              type="button"
              onClick={openAddQuotation}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 cursor-pointer self-start sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              <span>Add Quotation</span>
            </button>
          </div>

          {quotations.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/60 p-10 text-center space-y-2">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                No quotations yet
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Create a quotation to track pricing and approval status for{" "}
                {client.name}.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {quotations.map((q) => (
                <div
                  key={q.id}
                  className="glass glass-hover rounded-xl p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h4 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                          {q.title}
                        </h4>
                        <span className="text-base font-bold text-indigo-600 dark:text-indigo-400">
                          {formatINR(q.amount)}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {q.sentAt
                          ? `Sent ${formatISTDateTime(q.sentAt)}`
                          : `Created ${formatISTDateTime(q.createdAt)}`}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={q.status}
                        disabled={busyQuotationId === q.id}
                        onChange={(e) =>
                          handleStatusChange(q.id, e.target.value)
                        }
                        aria-label={`Change status for ${q.title}`}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium capitalize focus:outline-none cursor-pointer ${
                          QUOTATION_STATUS_STYLES[q.status] ||
                          QUOTATION_STATUS_STYLES.draft
                        }`}
                      >
                        <option value="draft">Draft</option>
                        <option value="sent">Sent</option>
                        <option value="accepted">Accepted</option>
                        <option value="rejected">Rejected</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => openEditQuotation(q)}
                        disabled={busyQuotationId === q.id}
                        className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                        aria-label={`Edit ${q.title}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuotation(q.id)}
                        disabled={busyQuotationId === q.id}
                        className="p-1.5 rounded-md text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:text-zinc-400 dark:hover:text-red-400 dark:hover:bg-red-950/40 cursor-pointer"
                        aria-label={`Delete ${q.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {q.notes && (
                    <p className="text-sm text-zinc-600 dark:text-zinc-300 whitespace-pre-wrap">
                      {q.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: TASKS */}
      {activeTab === "tasks" && (
        <div className="space-y-4">
          <div className="glass flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl p-4">
            <div>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Tasks &amp; Follow-ups
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Action items and commitments for {client.name} (IST)
              </p>
            </div>
            <button
              type="button"
              onClick={openAddTask}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 cursor-pointer self-start sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              <span>Add Task</span>
            </button>
          </div>

          {tasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/60 p-10 text-center space-y-2">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                No tasks for {client.name} yet
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Add a task, follow-up, or commitment linked to this client.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {tasks.map((task) => {
                const overdue = nowMs > 0 && isTaskOverdue(task, nowMs);

                return (
                  <div
                    key={task.id}
                    className="glass glass-hover rounded-xl p-5 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center rounded-full border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-2.5 py-0.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                            {TASK_TYPE_LABELS[task.type] || "Task"}
                          </span>
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
                              TASK_PRIORITY_STYLES[task.priority] ||
                              TASK_PRIORITY_STYLES.medium
                            }`}
                          >
                            {task.priority}
                          </span>
                          {overdue && (
                            <span className="inline-flex items-center rounded-full border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:text-red-300">
                              Overdue
                            </span>
                          )}
                        </div>

                        <h4
                          className={`text-base font-semibold ${
                            task.status === "completed"
                              ? "line-through text-zinc-400 dark:text-zinc-500"
                              : "text-zinc-900 dark:text-zinc-100"
                          }`}
                        >
                          {task.title}
                        </h4>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                          {task.dueDate && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5" />
                              Due {formatISTDueDate(task.dueDate)}
                            </span>
                          )}
                          {task.reminderAt && (
                            <span className="inline-flex items-center gap-1">
                              <Bell className="h-3.5 w-3.5" />
                              Reminder {formatISTDateTime(task.reminderAt)}
                            </span>
                          )}
                          {task.completedAt && (
                            <span>
                              Completed {formatISTDateTime(task.completedAt)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          value={task.status}
                          disabled={busyTaskId === task.id}
                          onChange={(e) =>
                            handleTaskStatusChange(task.id, e.target.value)
                          }
                          aria-label={`Change status for ${task.title}`}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:outline-none cursor-pointer ${
                            TASK_STATUS_STYLES[task.status] ||
                            TASK_STATUS_STYLES.pending
                          }`}
                        >
                          <option value="pending">Pending</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                        </select>

                        <button
                          type="button"
                          onClick={() => openEditTask(task)}
                          disabled={busyTaskId === task.id}
                          className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                          aria-label={`Edit ${task.title}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTask(task.id)}
                          disabled={busyTaskId === task.id}
                          className="p-1.5 rounded-md text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:text-zinc-400 dark:hover:text-red-400 dark:hover:bg-red-950/40 cursor-pointer"
                          aria-label={`Delete ${task.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {task.description && (
                      <p className="text-sm text-zinc-600 dark:text-zinc-300 whitespace-pre-wrap">
                        {task.description}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {editOpen && (
        <ClientFormModal
          key={client.id}
          isOpen={editOpen}
          onClose={() => setEditOpen(false)}
          client={client}
        />
      )}

      <DeleteClientDialog
        isOpen={deleteOpen}
        client={client}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => {
          router.push("/clients");
          router.refresh();
        }}
      />

      {interactionModalOpen && (
        <InteractionFormModal
          key={editingInteraction?.id || "new-interaction"}
          isOpen={interactionModalOpen}
          onClose={() => setInteractionModalOpen(false)}
          clientId={client.id}
          interaction={editingInteraction}
        />
      )}

      {quotationModalOpen && (
        <QuotationFormModal
          key={editingQuotation?.id || "new-quotation"}
          isOpen={quotationModalOpen}
          onClose={() => setQuotationModalOpen(false)}
          clientId={client.id}
          quotation={editingQuotation}
        />
      )}

      {taskModalOpen && (
        <TaskFormModal
          key={editingTask?.id || "new-client-task"}
          isOpen={taskModalOpen}
          onClose={() => setTaskModalOpen(false)}
          task={editingTask}
          clients={[
            { id: client.id, name: client.name, company: client.company },
          ]}
          defaultClientId={client.id}
        />
      )}
      {shareSummaryOpen && aiSummary && (
        <ShareSummaryModal
          key={aiSummary.generatedAt || "share-summary"}
          isOpen={shareSummaryOpen}
          onClose={() => setShareSummaryOpen(false)}
          client={client}
          aiSummary={aiSummary}
        />
      )}
    </div>
  );
}
