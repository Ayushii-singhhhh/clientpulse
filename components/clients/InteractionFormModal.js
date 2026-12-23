"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { X, Loader2 } from "lucide-react";
import {
  createInteractionAction,
  updateInteractionAction,
} from "@/app/actions/interactions";
import { toISTDateTimeLocalInput } from "@/lib/dates";

const INTERACTION_TYPE_OPTIONS = [
  { value: "call", label: "Call" },
  { value: "meeting", label: "Meeting" },
  { value: "message", label: "Message" },
  { value: "note", label: "Note" },
  { value: "requirement", label: "Requirement" },
  { value: "update", label: "Update" },
];

function getInitialValues(interaction) {
  return {
    type: interaction?.type || "call",
    title: interaction?.title || "",
    details: interaction?.details || "",
    requirementsText: Array.isArray(interaction?.requirements)
      ? interaction.requirements.join("\n")
      : "",
    occurredAt: toISTDateTimeLocalInput(interaction?.occurredAt),
  };
}

export default function InteractionFormModal({
  isOpen,
  onClose,
  clientId,
  interaction = null,
}) {
  const router = useRouter();
  const isEditing = Boolean(interaction?.id);
  const [form, setForm] = useState(() => getInitialValues(interaction));
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e) {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    const payload = {
      clientId,
      type: form.type,
      title: form.title,
      details: form.details,
      requirements: form.requirementsText,
      occurredAt: form.occurredAt,
    };

    try {
      const result = isEditing
        ? await updateInteractionAction(interaction.id, payload)
        : await createInteractionAction(payload);

      if (result?.error) {
        setError(result.error);
        setSubmitting(false);
        return;
      }

      setSubmitting(false);
      onClose();
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="interaction-form-title"
    >
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <h2
            id="interaction-form-title"
            className="text-lg font-semibold text-zinc-900 dark:text-zinc-100"
          >
            {isEditing ? "Edit Interaction" : "Log Interaction"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="interaction-type"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
              >
                Type
              </label>
              <select
                id="interaction-type"
                value={form.type}
                onChange={(e) => updateField("type", e.target.value)}
                className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {INTERACTION_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="interaction-occurred-at"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
              >
                Date &amp; Time (IST)
              </label>
              <input
                id="interaction-occurred-at"
                type="datetime-local"
                required
                value={form.occurredAt}
                onChange={(e) => updateField("occurredAt", e.target.value)}
                className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="interaction-title"
              className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
            >
              Title <span className="text-red-500">*</span>
            </label>
            <input
              id="interaction-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => updateField("title", e.target.value)}
              placeholder="Discovery call about redesign scope"
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="interaction-details"
              className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
            >
              Details
            </label>
            <textarea
              id="interaction-details"
              rows={3}
              value={form.details}
              onChange={(e) => updateField("details", e.target.value)}
              placeholder="Summary of the conversation, decisions, or next steps..."
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="interaction-requirements"
              className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
            >
              Requirements Discussed
            </label>
            <textarea
              id="interaction-requirements"
              rows={3}
              value={form.requirementsText}
              onChange={(e) => updateField("requirementsText", e.target.value)}
              placeholder={"Mobile-responsive landing page\nGST invoice export"}
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Enter one requirement per line.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {submitting
                  ? "Saving..."
                  : isEditing
                  ? "Save Changes"
                  : "Save Interaction"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
