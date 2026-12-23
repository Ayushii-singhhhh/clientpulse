import { Suspense } from "react";
import { requireUserId } from "@/lib/auth";
import { listTasks, listClientOptions } from "@/lib/services/tasks";
import TasksView from "@/components/tasks/TasksView";

function TasksSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-40 rounded-md bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-4 w-64 rounded-md bg-zinc-200 dark:bg-zinc-800" />
        </div>
        <div className="h-10 w-28 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
      </div>
      <div className="h-28 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-64 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
    </div>
  );
}

async function TasksContent() {
  const userId = await requireUserId();
  const [tasks, clients] = await Promise.all([
    listTasks(userId),
    listClientOptions(userId),
  ]);

  return (
    <TasksView
      tasks={tasks}
      clients={clients}
      initialNowIso={new Date().toISOString()}
    />
  );
}

export default function TasksPage() {
  return (
    <Suspense fallback={<TasksSkeleton />}>
      <TasksContent />
    </Suspense>
  );
}
