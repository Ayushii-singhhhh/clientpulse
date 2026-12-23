import { Suspense } from "react";
import { requireUserId } from "@/lib/auth";
import { getISTDateKey } from "@/lib/dates";
import { getTimelineEvents } from "@/lib/services/timeline";
import { listClientOptions } from "@/lib/services/tasks";
import TimelineView from "@/components/timeline/TimelineView";

function TimelineSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-44 rounded-md bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-4 w-56 rounded-md bg-zinc-200 dark:bg-zinc-800" />
        </div>
        <div className="h-9 w-40 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
      </div>
      <div className="h-28 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-64 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
    </div>
  );
}

async function TimelineContent({ searchParams }) {
  const resolved = await searchParams;
  const userId = await requireUserId();
  const todayIST = getISTDateKey(new Date().toISOString());

  const mode = resolved?.mode === "range" ? "range" : "single";
  const selectedDate =
    typeof resolved?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(resolved.date)
      ? resolved.date
      : todayIST;
  const fromDate =
    mode === "range" &&
    typeof resolved?.from === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(resolved.from)
      ? resolved.from
      : selectedDate;
  const toDate =
    mode === "range" &&
    typeof resolved?.to === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(resolved.to)
      ? resolved.to
      : fromDate;
  const clientFilter =
    typeof resolved?.client === "string" ? resolved.client : "";
  const typeFilter = typeof resolved?.type === "string" ? resolved.type : "";

  const [{ events }, clients] = await Promise.all([
    getTimelineEvents(userId, {
      fromDate: mode === "range" ? fromDate : selectedDate,
      toDate: mode === "range" ? toDate : selectedDate,
      clientId: clientFilter,
      type: typeFilter,
    }),
    listClientOptions(userId),
  ]);

  return (
    <TimelineView
      events={events}
      clients={clients}
      todayIST={todayIST}
      mode={mode}
      selectedDate={selectedDate}
      fromDate={fromDate}
      toDate={toDate}
      clientFilter={clientFilter}
      typeFilter={typeFilter}
    />
  );
}

export default function TimelinePage({ searchParams }) {
  return (
    <Suspense fallback={<TimelineSkeleton />}>
      <TimelineContent searchParams={searchParams} />
    </Suspense>
  );
}
