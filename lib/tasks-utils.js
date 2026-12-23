import { getISTDateKey, IST_TIMEZONE } from "@/lib/dates";

export function isTaskOverdue(task, nowMs) {
  if (task.status === "completed" || !task.dueDate) return false;
  return new Date(task.dueDate).getTime() < nowMs;
}

export function isReminderDue(task, nowMs) {
  if (task.status === "completed" || !task.reminderAt) return false;
  return new Date(task.reminderAt).getTime() <= nowMs;
}

export function isTaskDueToday(task, todayIST) {
  if (task.status === "completed" || !task.dueDate) return false;
  return getISTDateKey(task.dueDate) === todayIST;
}

export function isTaskUpcoming(task, todayIST) {
  if (task.status === "completed" || !task.dueDate) return false;
  const dueKey = getISTDateKey(task.dueDate);
  return Boolean(dueKey) && dueKey > todayIST;
}

/**
 * Return "YYYY-MM-DD" in Asia/Kolkata for `offsetDays` from `baseIso`.
 */
export function getISTDateKeyWithOffset(baseIso, offsetDays) {
  const baseKey = getISTDateKey(baseIso);
  if (!baseKey) return "";
  const noonIST = new Date(`${baseKey}T12:00:00+05:30`);
  noonIST.setUTCDate(noonIST.getUTCDate() + offsetDays);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(noonIST);
}

/**
 * Compute tab counts matching the /tasks page rules in Asia/Kolkata.
 */
export function getTaskTabCounts(tasks, nowIso) {
  const nowMs = new Date(nowIso).getTime();
  const todayIST = getISTDateKey(nowIso);

  const counts = {
    today: 0,
    upcoming: 0,
    overdue: 0,
    completed: 0,
    all: tasks.length,
  };

  for (const task of tasks) {
    if (task.status === "completed") {
      counts.completed += 1;
      continue;
    }

    if (isTaskOverdue(task, nowMs)) {
      counts.overdue += 1;
    }

    if (isTaskDueToday(task, todayIST)) {
      counts.today += 1;
    } else if (isTaskUpcoming(task, todayIST)) {
      counts.upcoming += 1;
    }
  }

  return counts;
}
