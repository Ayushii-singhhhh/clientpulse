"use client";

import { useState } from "react";
import {
  X as CloseIcon,
  Copy,
  Check,
  MessageCircle,
  Mail,
  Send,
  Share2,
  ExternalLink,
} from "lucide-react";
import { formatISTDateTime } from "@/lib/dates";

const MAX_SHARE_URL_LENGTH = 2000;
const X_TEXT_LIMIT = 280;

function stripMarkdown(value) {
  if (!value) return "";
  return String(value)
    .replace(/\*\*|__/g, "")
    .replace(/`+/g, "")
    .replace(/^\s*#{1,6}\s+/gm, "")
    .replace(/^\s*[-*]\s+/gm, "")
    .trim();
}

export function normalizeWhatsAppPhone(rawPhone) {
  if (!rawPhone || typeof rawPhone !== "string") return null;
  let digits = rawPhone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length >= 11 && digits.length <= 15) {
    return digits;
  }
  return null;
}

export function formatSummaryPlainText(client, aiSummary) {
  if (!aiSummary?.content) return "";
  const c = aiSummary.content;
  const clientHeader = client.company
    ? `${client.name} (${client.company})`
    : client.name;
  const dateLabel = aiSummary.generatedAt
    ? `${formatISTDateTime(aiSummary.generatedAt)} IST`
    : `${formatISTDateTime(new Date().toISOString())} IST`;

  const lines = [
    `Client: ${stripMarkdown(clientHeader)}`,
    `Date: ${dateLabel}`,
    "",
    `Project Status: ${stripMarkdown(c.projectStatus) || "Not available"}`,
    `Next Recommended Action: ${
      stripMarkdown(c.nextRecommendedAction) || "Not available"
    }`,
    `Last Quotation: ${stripMarkdown(c.lastQuotation) || "Not available"}`,
  ];

  const listSections = [
    ["Previous Discussions", c.previousDiscussions],
    ["Requirements", c.requirements],
    ["Pending Commitments", c.pendingCommitments],
    ["Previous Meetings", c.previousMeetings],
  ];

  for (const [heading, items] of listSections) {
    if (Array.isArray(items) && items.length > 0) {
      lines.push("", `${heading}:`);
      items.forEach((item, idx) => {
        const clean = stripMarkdown(item);
        if (clean) {
          lines.push(`${idx + 1}. ${clean}`);
        }
      });
    }
  }

  return lines.join("\n");
}

export async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const el = document.createElement("textarea");
  el.value = text;
  el.setAttribute("readonly", "");
  el.style.position = "fixed";
  el.style.opacity = "0";
  document.body.appendChild(el);
  el.select();
  document.execCommand("copy");
  document.body.removeChild(el);
}

export default function ShareSummaryModal({
  isOpen,
  onClose,
  client,
  aiSummary,
}) {
  const [text, setText] = useState(() =>
    formatSummaryPlainText(client, aiSummary)
  );
  const [sendToClient, setSendToClient] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const waPhone = normalizeWhatsAppPhone(client?.phone);
  const subject = `${client?.name || "Client"} — Summary`;
  const isTooLongForX = text.length > X_TEXT_LIMIT;

  async function handleCopy(customNotice = "Copied to clipboard.") {
    setError("");
    setNotice("");
    if (!text.trim()) {
      setError("Summary text cannot be empty.");
      return false;
    }
    try {
      await copyTextToClipboard(text);
      setCopied(true);
      setNotice(customNotice);
      setTimeout(() => setCopied(false), 2000);
      return true;
    } catch {
      setError("Could not copy automatically. Please select and copy the text.");
      return false;
    }
  }

  async function openPrefilledLink(label, url, { maxTextLen = null } = {}) {
    setError("");
    setNotice("");
    if (!text.trim()) {
      setError("Summary text cannot be empty.");
      return;
    }

    if (
      (maxTextLen && text.length > maxTextLen) ||
      url.length > MAX_SHARE_URL_LENGTH
    ) {
      const limitMsg = maxTextLen
        ? `Too long for ${label} (${text.length}/${maxTextLen} chars).`
        : `The text is too long for a ${label} link.`;
      const ok = await handleCopy(`${limitMsg} Copied to clipboard — paste it in ${label}.`);
      if (!ok) {
        setError(`${limitMsg} Please copy the text above and paste it in ${label}.`);
      }
      return;
    }

    if (url.startsWith("mailto:")) {
      window.location.href = url;
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
    setNotice(`Opened ${label}. Review and complete sharing there.`);
  }

  async function handleCopyAndOpen(label, url) {
    setError("");
    setNotice("");
    if (!text.trim()) {
      setError("Summary text cannot be empty.");
      return;
    }
    const ok = await handleCopy(
      `Summary copied to clipboard. Paste it into ${label}.`
    );
    window.open(url, "_blank", "noopener,noreferrer");
    if (!ok) {
      setNotice(`Opened ${label}. Copy the text above and paste it there.`);
    }
  }

  const encodedText = encodeURIComponent(text);
  const encodedSubject = encodeURIComponent(subject);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share AI Summary"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-md rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 shadow-xl flex flex-col max-h-[90dvh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Share AI Summary
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            aria-label="Close share menu"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="share-summary-text"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
              >
                Plain-text summary
              </label>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {text.length} chars
              </span>
            </div>
            <textarea
              id="share-summary-text"
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {waPhone && (
            <label className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={sendToClient}
                onChange={(e) => setSendToClient(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-700 text-indigo-600 focus:ring-indigo-500"
              />
              <span>WhatsApp directly to this client (+{waPhone})</span>
            </label>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                openPrefilledLink(
                  "WhatsApp",
                  sendToClient && waPhone
                    ? `https://wa.me/${waPhone}?text=${encodedText}`
                    : `https://wa.me/?text=${encodedText}`
                )
              }
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
              <span>WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openPrefilledLink(
                  "Gmail",
                  `https://mail.google.com/mail/?view=cm&fs=1&su=${encodedSubject}&body=${encodedText}`
                )
              }
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Mail className="h-3.5 w-3.5 text-red-400 shrink-0" />
              <span>Gmail</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openPrefilledLink(
                  "Email app",
                  `mailto:?subject=${encodedSubject}&body=${encodedText}`
                )
              }
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Mail className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
              <span>Email app</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openPrefilledLink(
                  "Telegram",
                  `https://t.me/share/url?text=${encodedText}`
                )
              }
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              <span>Telegram</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openPrefilledLink(
                  "X",
                  `https://twitter.com/intent/tweet?text=${encodedText}`,
                  { maxTextLen: X_TEXT_LIMIT }
                )
              }
              className="inline-flex items-center justify-between gap-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Share2 className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                <span>X</span>
              </span>
              {isTooLongForX && (
                <span className="text-[10px] text-amber-400">Copy</span>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                openPrefilledLink(
                  "LinkedIn",
                  `https://www.linkedin.com/feed/?shareActive=true&mini=true&text=${encodedText}`
                )
              }
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5 text-blue-400 shrink-0" />
              <span>LinkedIn</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleCopyAndOpen("Instagram", "https://www.instagram.com/")
              }
              className="col-span-2 inline-flex items-center justify-between gap-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <ExternalLink className="h-3.5 w-3.5 text-pink-400 shrink-0" />
                <span>Instagram · Copy and open</span>
              </span>
              <span className="text-[11px] text-zinc-400">Paste there</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleCopyAndOpen("Facebook", "https://www.facebook.com/")
              }
              className="col-span-2 inline-flex items-center justify-between gap-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <ExternalLink className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                <span>Facebook · Copy and open</span>
              </span>
              <span className="text-[11px] text-zinc-400">Paste there</span>
            </button>

            <button
              type="button"
              onClick={() => handleCopy()}
              className="col-span-2 inline-flex items-center justify-center gap-2 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-2 text-xs font-medium text-indigo-300 hover:bg-indigo-500/20 cursor-pointer"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? "Copied" : "Copy text"}</span>
            </button>
          </div>

          {notice && (
            <div
              role="status"
              className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300"
            >
              {notice}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
