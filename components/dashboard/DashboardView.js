"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Users,
  CalendarCheck,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Bell,
  Calendar,
  Activity,
  IndianRupee,
  ArrowRight,
} from "lucide-react";
import { updateTaskStatusAction } from "@/app/actions/tasks";
import {
  formatISTDate,
  formatISTDateTime,
  formatISTDueDate,
  formatINR,
} from "@/lib/dates";

const STATUS_STYLES = {
  pending:
    "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  in_progress:
    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900/60",
  completed:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60",
};

const PRIORITY_STYLES = {
  high: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900/60",
  medium:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60",
  low: "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700",
};

export default function DashboardView({ data }) {
  const router = useRouter();
  const [busyTaskId, setBusyTaskId] = useState(null);
  const [actionError, setActionError] = useState("");

  const {
    stats,
    todaysTasks,
    overdueTasks,
    upcomingFollowUps,
    dueReminders,
    recentActivities,
  } = data;

  async function handleStatusChange(taskId, nextStatus) {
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

  const statCards = [
    {
      label: "Active Clients",
      value: stats.activeClients,
      href: "/clients?status=active",
      icon: Users,
      accent: "text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50",
    },
    {
      label: "Today's Tasks",
      value: stats.todaysTasks,
      href: "/tasks?tab=today",
      icon: CalendarCheck,
      accent: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50",
    },
    {
      label: "Pending Tasks",
      value: stats.pendingTasks,
      href: "/tasks?tab=all&status=pending",
      icon: Clock,
      accent: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50",
    },
    {
      label: "Completed Tasks",
      value: stats.completedTasks,
      href: "/tasks?tab=completed",
      icon: CheckCircle2,
      accent: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50",
    },
    {
      label: "Overdue Tasks",
      value: stats.overdueTasks,
      href: "/tasks?tab=overdue",
      icon: AlertTriangle,
      accent: "text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Dashboard
        </h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Your daily workspace summary in IST (Asia/Kolkata).
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="group glass glass-hover rounded-xl p-4"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${card.accent}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <ArrowRight className="h-4 w-4 text-zinc-400 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                {card.value}
              </p>
              <p className="mt-0.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {card.label}
              </p>
            </Link>
          );
        })}
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          {actionError}
        </div>
      )}

      {/* Due Reminders */}
      <section className="glass glass-hover rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            <Bell className="h-4 w-4 text-amber-500" />
            <span>Due Reminders ({dueReminders.length})</span>
          </h3>
          <Link
            href="/tasks"
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            View all tasks
          </Link>
        </div>

        {dueReminders.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No due reminders right now.
          </p>
        ) : (
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {dueReminders.map((task) => (
              <li
                key={`rem-${task.id}`}
                className="relative py-3 px-2 -mx-2 rounded-lg hover:bg-zinc-800/40 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <Link
                  href={task.client ? `/clients/${task.client.id}` : "/tasks"}
                  aria-label={`Open ${task.title}`}
                  onClick={(e) => {
                    if (
                      typeof window !== "undefined" &&
                      window.getSelection()?.toString()
                    ) {
                      e.preventDefault();
                    }
                  }}
                  className="absolute inset-0 z-0 rounded-lg"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    {task.title}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Reminder: {formatISTDateTime(task.reminderAt)}
                    {task.client && (
                      <>
                        {" · "}
                        <Link
                          href={`/clients/${task.client.id}`}
                          className="relative z-10 text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          {task.client.name}
                        </Link>
                      </>
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={busyTaskId === task.id}
                  onClick={() => handleStatusChange(task.id, "completed")}
                  className="relative z-10 inline-flex items-center gap-1 self-start sm:self-auto rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer shrink-0"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark Done
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Main 2-column grid: Today's Tasks & Overdue Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Tasks */}
        <section className="glass glass-hover rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              <CalendarCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Today&apos;s Tasks ({todaysTasks.length})</span>
            </h3>
            <Link
              href="/tasks?tab=today"
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Open Today
            </Link>
          </div>

          {todaysTasks.length === 0 ? (
            <div className="rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 p-6 text-center">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                No tasks due today.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {todaysTasks.map((task) => (
                <li
                  key={task.id}
                  className="relative py-3 px-2 -mx-2 rounded-lg hover:bg-zinc-800/40 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <Link
                    href={
                      task.client
                        ? `/clients/${task.client.id}`
                        : "/tasks?tab=today"
                    }
                    aria-label={`Open ${task.title}`}
                    onClick={(e) => {
                      if (
                        typeof window !== "undefined" &&
                        window.getSelection()?.toString()
                      ) {
                        e.preventDefault();
                      }
                    }}
                    className="absolute inset-0 z-0 rounded-lg"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${
                          PRIORITY_STYLES[task.priority] ||
                          PRIORITY_STYLES.medium
                        }`}
                      >
                        {task.priority}
                      </span>
                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {task.title}
                      </p>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Due {formatISTDueDate(task.dueDate)}
                      {task.client && (
                        <>
                          {" · "}
                          <Link
                            href={`/clients/${task.client.id}`}
                            className="relative z-10 text-indigo-600 dark:text-indigo-400 hover:underline"
                          >
                            {task.client.name}
                          </Link>
                        </>
                      )}
                    </p>
                  </div>

                  <select
                    value={task.status}
                    disabled={busyTaskId === task.id}
                    onChange={(e) =>
                      handleStatusChange(task.id, e.target.value)
                    }
                    aria-label={`Change status for ${task.title}`}
                    className={`relative z-10 rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:outline-none cursor-pointer self-start sm:self-auto shrink-0 ${
                      STATUS_STYLES[task.status] || STATUS_STYLES.pending
                    }`}
                  >
                    <option value="pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Overdue Tasks */}
        <section className="glass glass-hover rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
              <span>Overdue Tasks ({overdueTasks.length})</span>
            </h3>
            <Link
              href="/tasks?tab=overdue"
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Open Overdue
            </Link>
          </div>

          {overdueTasks.length === 0 ? (
            <div className="rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 p-6 text-center">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                You&apos;re all caught up — no overdue tasks.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {overdueTasks.map((task) => (
                <li
                  key={task.id}
                  className="relative py-3 px-2 -mx-2 rounded-lg hover:bg-zinc-800/40 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <Link
                    href={
                      task.client
                        ? `/clients/${task.client.id}`
                        : "/tasks?tab=overdue"
                    }
                    aria-label={`Open ${task.title}`}
                    onClick={(e) => {
                      if (
                        typeof window !== "undefined" &&
                        window.getSelection()?.toString()
                      ) {
                        e.preventDefault();
                      }
                    }}
                    className="absolute inset-0 z-0 rounded-lg"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:text-red-300">
                        Overdue
                      </span>
                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {task.title}
                      </p>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Due {formatISTDueDate(task.dueDate)}
                      {task.client && (
                        <>
                          {" · "}
                          <Link
                            href={`/clients/${task.client.id}`}
                            className="relative z-10 text-indigo-600 dark:text-indigo-400 hover:underline"
                          >
                            {task.client.name}
                          </Link>
                        </>
                      )}
                    </p>
                  </div>

                  <select
                    value={task.status}
                    disabled={busyTaskId === task.id}
                    onChange={(e) =>
                      handleStatusChange(task.id, e.target.value)
                    }
                    aria-label={`Change status for ${task.title}`}
                    className={`relative z-10 rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:outline-none cursor-pointer self-start sm:self-auto shrink-0 ${
                      STATUS_STYLES[task.status] || STATUS_STYLES.pending
                    }`}
                  >
                    <option value="pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Bottom 2-column grid: Upcoming Follow-ups (next 7 days) & Recent Client Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Follow-ups (next 7 days) */}
        <section className="glass glass-hover rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              <Calendar className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>
                Upcoming Follow-ups (Next 7 Days · {upcomingFollowUps.length})
              </span>
            </h3>
            <Link
              href="/tasks?tab=upcoming"
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              View Upcoming
            </Link>
          </div>

          {upcomingFollowUps.length === 0 ? (
            <div className="rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 p-6 text-center">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                No follow-ups scheduled for the next 7 days.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {upcomingFollowUps.map((task) => (
                <li
                  key={task.id}
                  className="relative py-3 px-2 -mx-2 rounded-lg hover:bg-zinc-800/40 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <Link
                    href={
                      task.client
                        ? `/clients/${task.client.id}`
                        : "/tasks?tab=upcoming"
                    }
                    aria-label={`Open ${task.title}`}
                    onClick={(e) => {
                      if (
                        typeof window !== "undefined" &&
                        window.getSelection()?.toString()
                      ) {
                        e.preventDefault();
                      }
                    }}
                    className="absolute inset-0 z-0 rounded-lg"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {task.title}
                    </p>
                    {task.client && (
                      <Link
                        href={`/clients/${task.client.id}`}
                        className="relative z-10 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        {task.client.name}
                      </Link>
                    )}
                  </div>
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 shrink-0">
                    {formatISTDueDate(task.dueDate)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Client Activities */}
        <section className="glass glass-hover rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              <Activity className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>Recent Client Activities</span>
            </h3>
            <Link
              href="/clients"
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              All Clients
            </Link>
          </div>

          {recentActivities.length === 0 ? (
            <div className="rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 p-6 text-center">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                No recent interactions or quotations yet.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {recentActivities.map((act) => (
                <li
                  key={act.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-2 py-0.5 text-[11px] font-medium capitalize text-zinc-700 dark:text-zinc-300">
                        {act.subType}
                      </span>
                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {act.title}
                      </p>
                      {act.kind === "quotation" && act.amount !== null && (
                        <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          <IndianRupee className="h-3 w-3" />
                          {formatINR(act.amount).replace(/^₹/, "")}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      {act.clientId ? (
                        <Link
                          href={`/clients/${act.clientId}`}
                          className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          {act.clientName}
                        </Link>
                      ) : (
                        <span>{act.clientName}</span>
                      )}
                    </div>
                  </div>

                  <span className="text-xs text-zinc-500 dark:text-zinc-400 shrink-0">
                    {formatISTDateTime(act.occurredAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
