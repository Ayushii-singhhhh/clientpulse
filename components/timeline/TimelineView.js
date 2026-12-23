"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  IndianRupee,
} from "lucide-react";
import { formatISTDate, formatISTDateTime, formatINR } from "@/lib/dates";
import { getISTDateKeyWithOffset } from "@/lib/tasks-utils";

const EVENT_TYPE_LABELS = {
  interaction: "Interaction",
  quotation: "Quotation",
  task_created: "Task Created",
  task_completed: "Task Completed",
  task_due: "Task Due",
};

const EVENT_TYPE_STYLES = {
  interaction:
    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900/60",
  quotation:
    "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-900/60",
  task_created:
    "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  task_completed:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60",
  task_due:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60",
};

export default function TimelineView({
  events,
  clients,
  todayIST,
  mode,
  selectedDate,
  fromDate,
  toDate,
  clientFilter,
  typeFilter,
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const yesterdayIST = getISTDateKeyWithOffset(
    `${todayIST}T12:00:00+05:30`,
    -1
  );

  function pushParams(next) {
    const params = new URLSearchParams();
    const nextMode = next.mode ?? mode;

    if (nextMode === "range") {
      params.set("mode", "range");
      params.set("from", next.from ?? fromDate);
      params.set("to", next.to ?? toDate);
    } else {
      const targetDate = next.date ?? selectedDate;
      if (targetDate && targetDate !== todayIST) {
        params.set("date", targetDate);
      }
    }

    const nextClient = next.client !== undefined ? next.client : clientFilter;
    const nextType = next.type !== undefined ? next.type : typeFilter;

    if (nextClient) params.set("client", nextClient);
    if (nextType) params.set("type", nextType);

    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/timeline?${qs}` : "/timeline");
    });
  }

  function stepDay(delta) {
    const nextDate = getISTDateKeyWithOffset(
      `${selectedDate}T12:00:00+05:30`,
      delta
    );
    pushParams({ mode: "single", date: nextDate });
  }

  const headingLabel =
    mode === "range"
      ? `${formatISTDate(`${fromDate}T12:00:00+05:30`)} – ${formatISTDate(
          `${toDate}T12:00:00+05:30`
        )}`
      : formatISTDate(`${selectedDate}T12:00:00+05:30`);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Activity Timeline
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {headingLabel} (IST) · {events.length}{" "}
            {events.length === 1 ? "event" : "events"}
          </p>
        </div>

        {/* Single Day vs Range Toggle */}
        <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-1 self-start sm:self-auto">
          <button
            type="button"
            disabled={isPending}
            onClick={() => pushParams({ mode: "single", date: selectedDate })}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              mode === "single"
                ? "bg-indigo-600 text-white"
                : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
          >
            Single Day
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              pushParams({
                mode: "range",
                from: fromDate || selectedDate,
                to: toDate || selectedDate,
              })
            }
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              mode === "range"
                ? "bg-indigo-600 text-white"
                : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
          >
            Date Range
          </button>
        </div>
      </div>

      {/* Date & Filter Controls */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-4">
        {mode === "single" ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={() => pushParams({ mode: "single", date: todayIST })}
              className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                selectedDate === todayIST
                  ? "bg-indigo-600 text-white"
                  : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              }`}
            >
              Today
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => pushParams({ mode: "single", date: yesterdayIST })}
              className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                selectedDate === yesterdayIST
                  ? "bg-indigo-600 text-white"
                  : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              }`}
            >
              Yesterday
            </button>

            <div className="flex items-center gap-1 ml-0 sm:ml-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => stepDay(-1)}
                className="p-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                aria-label="Previous day"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <input
                type="date"
                value={selectedDate}
                disabled={isPending}
                onChange={(e) =>
                  e.target.value &&
                  pushParams({ mode: "single", date: e.target.value })
                }
                aria-label="Select date (IST)"
                className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-1.5 text-sm text-zinc-900 dark:text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={isPending}
                onClick={() => stepDay(1)}
                className="p-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                aria-label="Next day"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-sm">
              <label
                htmlFor="timeline-from"
                className="text-xs font-medium text-zinc-500 dark:text-zinc-400"
              >
                From
              </label>
              <input
                id="timeline-from"
                type="date"
                value={fromDate}
                disabled={isPending}
                onChange={(e) =>
                  e.target.value &&
                  pushParams({ mode: "range", from: e.target.value })
                }
                className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-1.5 text-sm text-zinc-900 dark:text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 text-sm">
              <label
                htmlFor="timeline-to"
                className="text-xs font-medium text-zinc-500 dark:text-zinc-400"
              >
                To
              </label>
              <input
                id="timeline-to"
                type="date"
                value={toDate}
                disabled={isPending}
                onChange={(e) =>
                  e.target.value &&
                  pushParams({ mode: "range", to: e.target.value })
                }
                className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-1.5 text-sm text-zinc-900 dark:text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Client & Event Type Filters */}
        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-zinc-100 dark:border-zinc-800">
          <select
            value={clientFilter}
            disabled={isPending}
            onChange={(e) => pushParams({ client: e.target.value })}
            aria-label="Filter by client"
            className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            disabled={isPending}
            onChange={(e) => pushParams({ type: e.target.value })}
            aria-label="Filter by activity type"
            className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All types</option>
            <option value="interaction">Interactions</option>
            <option value="quotation">Quotations</option>
            <option value="task_created">Tasks Created</option>
            <option value="task_completed">Tasks Completed</option>
            <option value="task_due">Tasks Due</option>
          </select>

          {(clientFilter || typeFilter) && (
            <button
              type="button"
              disabled={isPending}
              onClick={() => pushParams({ client: "", type: "" })}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 underline cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Events List */}
      {events.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/60 p-10 text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">
            <Clock className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            No activity recorded for this period
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Try another date, switch to a date range, or clear filters.
          </p>
        </div>
      ) : (
        <div
          className={`space-y-3 transition-opacity ${
            isPending ? "opacity-60" : "opacity-100"
          }`}
        >
          {events.map((ev) => (
            <div
              key={ev.id}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      EVENT_TYPE_STYLES[ev.eventType] ||
                      EVENT_TYPE_STYLES.task_created
                    }`}
                  >
                    {EVENT_TYPE_LABELS[ev.eventType] || ev.eventType}
                  </span>
                  {ev.subLabel && ev.eventType !== "task_created" && ev.eventType !== "task_completed" && ev.eventType !== "task_due" && (
                    <span className="text-xs font-medium capitalize text-zinc-500 dark:text-zinc-400">
                      {ev.subLabel}
                    </span>
                  )}
                  {ev.eventType === "quotation" &&
                    ev.amount !== undefined && (
                      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        <IndianRupee className="h-3 w-3" />
                        {formatINR(ev.amount).replace(/^₹/, "")}
                      </span>
                    )}
                </div>

                {ev.href ? (
                  <Link
                    href={ev.href}
                    className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100 hover:text-indigo-600 dark:hover:text-indigo-400 block truncate"
                  >
                    {ev.title}
                  </Link>
                ) : (
                  <p className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {ev.title}
                  </p>
                )}

                {ev.clientName && ev.clientId && (
                  <Link
                    href={`/clients/${ev.clientId}`}
                    className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline inline-block"
                  >
                    {ev.clientName}
                  </Link>
                )}
              </div>

              <span className="text-xs text-zinc-500 dark:text-zinc-400 shrink-0">
                {formatISTDateTime(ev.timestamp)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
