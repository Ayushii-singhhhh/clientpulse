"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Bell,
  Pencil,
  Trash2,
  CheckCircle2,
  Calendar,
  Mic,
  CheckSquare,
} from "lucide-react";
import TaskFormModal from "@/components/tasks/TaskFormModal";
import NotificationToggle from "@/components/tasks/NotificationToggle";
import {
  deleteTaskAction,
  updateTaskStatusAction,
} from "@/app/actions/tasks";
import {
  formatISTDateTime,
  formatISTDueDate,
  getISTDateKey,
} from "@/lib/dates";
import {
  isTaskOverdue,
  isReminderDue,
  isTaskDueToday,
  isTaskUpcoming,
  getTaskTabCounts,
} from "@/lib/tasks-utils";

const VALID_TABS = new Set(["today", "upcoming", "overdue", "completed", "all"]);

const TABS = [
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "overdue", label: "Overdue" },
  { id: "completed", label: "Completed" },
  { id: "all", label: "All" },
];

const TYPE_LABELS = {
  task: "Task",
  follow_up: "Follow-up",
  commitment: "Commitment",
};

const PRIORITY_STYLES = {
  high: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900/60",
  medium:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60",
  low: "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700",
};

const STATUS_STYLES = {
  pending:
    "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  in_progress:
    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900/60",
  completed:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60",
};

export default function TasksView({
  tasks,
  clients,
  initialNowIso,
  initialTab = "today",
  initialStatus = "",
  initialClient = "",
  initialDate = "",
}) {
  const router = useRouter();
  const activeTab = VALID_TABS.has(initialTab) ? initialTab : "today";
  const clientFilter = initialClient;
  const statusFilter = initialStatus;
  const dateFilter = initialDate;
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [busyTaskId, setBusyTaskId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  function updateFilters({
    tab = activeTab,
    client = clientFilter,
    status = statusFilter,
    date = dateFilter,
  }) {
    const params = new URLSearchParams();
    if (tab && tab !== "today") params.set("tab", tab);
    if (client) params.set("client", client);
    if (status) params.set("status", status);
    if (date) params.set("date", date);
    const qs = params.toString();
    router.push(qs ? `/tasks?${qs}` : "/tasks");
  }

  const nowMs = useMemo(() => new Date(initialNowIso).getTime(), [initialNowIso]);
  const todayIST = useMemo(() => getISTDateKey(initialNowIso), [initialNowIso]);

  const dueReminders = useMemo(
    () => tasks.filter((t) => isReminderDue(t, nowMs)),
    [tasks, nowMs]
  );

  const tabCounts = useMemo(
    () => getTaskTabCounts(tasks, initialNowIso),
    [tasks, initialNowIso]
  );

  const visibleTasks = useMemo(() => {
    return tasks.filter((task) => {
      // Tab filter
      if (activeTab === "today") {
        if (!isTaskDueToday(task, todayIST)) return false;
      } else if (activeTab === "upcoming") {
        if (!isTaskUpcoming(task, todayIST)) return false;
      } else if (activeTab === "overdue") {
        if (!isTaskOverdue(task, nowMs)) return false;
      } else if (activeTab === "completed") {
        if (task.status !== "completed") return false;
      }

      // Secondary filters
      if (clientFilter === "__unassigned__") {
        if (task.clientId) return false;
      } else if (clientFilter && task.clientId !== clientFilter) {
        return false;
      }

      if (statusFilter && task.status !== statusFilter) {
        return false;
      }

      if (dateFilter && getISTDateKey(task.dueDate) !== dateFilter) {
        return false;
      }

      return true;
    });
  }, [
    tasks,
    activeTab,
    clientFilter,
    statusFilter,
    dateFilter,
    todayIST,
    nowMs,
  ]);

  function openAddModal() {
    setEditingTask(null);
    setModalOpen(true);
  }

  function openEditModal(task) {
    setEditingTask(task);
    setModalOpen(true);
  }

  async function handleStatusChange(taskId, nextStatus) {
    setActionError("");
    setActionSuccess("");
    setBusyTaskId(taskId);
    try {
      const res = await updateTaskStatusAction(taskId, nextStatus);
      if (res?.error) {
        setActionError(res.error);
      } else {
        setActionSuccess("Task status updated.");
        router.refresh();
      }
    } catch {
      setActionError("Unable to update task status.");
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleDelete(taskId) {
    setActionError("");
    setActionSuccess("");
    setBusyTaskId(taskId);
    try {
      const res = await deleteTaskAction(taskId);
      if (res?.error) {
        setActionError(res.error);
      } else {
        setActionSuccess("Task deleted.");
        router.refresh();
      }
    } catch {
      setActionError("Unable to delete task.");
    } finally {
      setBusyTaskId(null);
    }
  }

  const hasSecondaryFilters = Boolean(clientFilter || statusFilter || dateFilter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Tasks &amp; Follow-ups
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Manage daily tasks, client follow-ups, and commitments (IST).
          </p>
        </div>

        <div className="flex flex-wrap items-start gap-2.5 self-start sm:self-auto">
          <NotificationToggle />
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {/* In-App Reminders Banner */}
      {dueReminders.length > 0 && (
        <div className="glass glass-hover rounded-xl border-amber-200/80 dark:border-amber-700/40 p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-800 dark:text-amber-300">
            <Bell className="h-4 w-4 shrink-0" />
            <span>
              In-App Reminders ({dueReminders.length} due)
            </span>
          </div>
          <ul className="space-y-2">
            {dueReminders.map((rem) => (
              <li
                key={`rem-${rem.id}`}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-lg bg-white/80 dark:bg-zinc-900/80 border border-amber-200/70 dark:border-amber-900/40 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    {rem.title}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Reminder: {formatISTDateTime(rem.reminderAt)}
                    {rem.client ? ` · ${rem.client.name}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyTaskId === rem.id}
                    onClick={() => handleStatusChange(rem.id, "completed")}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Done
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Tabs + Filters */}
      <div className="glass rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => updateFilters({ tab: tab.id })}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? "bg-indigo-600 text-white"
                    : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none ${
                    isActive
                      ? "bg-indigo-500 text-white"
                      : "bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200"
                  }`}
                >
                  {tabCounts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-zinc-100 dark:border-zinc-800">
          <select
            value={clientFilter}
            onChange={(e) => updateFilters({ client: e.target.value })}
            aria-label="Filter by client"
            className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All clients</option>
            <option value="__unassigned__">Unassigned</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => updateFilters({ status: e.target.value })}
            aria-label="Filter by status"
            className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => updateFilters({ date: e.target.value })}
            aria-label="Filter by due date (IST)"
            className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:border-indigo-500 focus:outline-none"
          />

          {hasSecondaryFilters && (
            <button
              type="button"
              onClick={() =>
                updateFilters({ client: "", status: "", date: "" })
              }
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 underline cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {actionSuccess && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-300"
        >
          {actionSuccess}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          {actionError}
        </div>
      )}

      {/* Task List */}
      {visibleTasks.length === 0 ? (
        <div className="glass rounded-xl p-10 text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">
            <CheckSquare className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            No tasks in this view
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Add a task or switch tabs/filters to see more items.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleTasks.map((task) => {
            const overdue = isTaskOverdue(task, nowMs);

            return (
              <div
                key={task.id}
                onClick={
                  task.client
                    ? undefined
                    : (e) => {
                        if (
                          typeof window !== "undefined" &&
                          window.getSelection()?.toString()
                        ) {
                          return;
                        }
                        if (
                          e.target.closest(
                            "a, button, input, select, textarea, [role='button']"
                          )
                        ) {
                          return;
                        }
                        openEditModal(task);
                      }
                }
                className="relative glass glass-hover rounded-xl p-5 space-y-3 cursor-pointer hover:bg-zinc-800/40 transition-colors"
              >
                {task.client && (
                  <Link
                    href={`/clients/${task.client.id}`}
                    aria-label={`Open ${task.client.name} for ${task.title}`}
                    onClick={(e) => {
                      if (
                        typeof window !== "undefined" &&
                        window.getSelection()?.toString()
                      ) {
                        e.preventDefault();
                      }
                    }}
                    className="absolute inset-0 z-0 rounded-xl"
                  />
                )}
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-2.5 py-0.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        {TYPE_LABELS[task.type] || "Task"}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
                          PRIORITY_STYLES[task.priority] ||
                          PRIORITY_STYLES.medium
                        }`}
                      >
                        {task.priority}
                      </span>
                      {overdue && (
                        <span className="inline-flex items-center rounded-full border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:text-red-300">
                          Overdue
                        </span>
                      )}
                      {task.source === "voice" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                          <Mic className="h-3 w-3" />
                          Voice
                        </span>
                      )}
                    </div>

                    <h3
                      className={`text-base font-semibold ${
                        task.status === "completed"
                          ? "line-through text-zinc-400 dark:text-zinc-500"
                          : "text-zinc-900 dark:text-zinc-100"
                      }`}
                    >
                      {task.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                      {task.client && (
                        <Link
                          href={`/clients/${task.client.id}`}
                          className="relative z-10 font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          {task.client.name}
                        </Link>
                      )}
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

                  <div className="relative z-10 flex items-center gap-2 shrink-0">
                    <select
                      value={task.status}
                      disabled={busyTaskId === task.id}
                      onChange={(e) =>
                        handleStatusChange(task.id, e.target.value)
                      }
                      aria-label={`Change status for ${task.title}`}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:outline-none cursor-pointer ${
                        STATUS_STYLES[task.status] || STATUS_STYLES.pending
                      }`}
                    >
                      <option value="pending">Pending</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => openEditModal(task)}
                      disabled={busyTaskId === task.id}
                      className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                      aria-label={`Edit ${task.title}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(task.id)}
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

      {modalOpen && (
        <TaskFormModal
          key={editingTask?.id || "new-task"}
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          task={editingTask}
          clients={clients}
        />
      )}
    </div>
  );
}
