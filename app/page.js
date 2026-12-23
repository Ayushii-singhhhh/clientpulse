import { Suspense } from "react";
import { requireUserId } from "@/lib/auth";
import { getDashboardData } from "@/lib/services/dashboard";
import DashboardView from "@/components/dashboard/DashboardView";

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-36 rounded-md bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-4 w-64 rounded-md bg-zinc-200 dark:bg-zinc-800" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="h-28 rounded-xl bg-zinc-200 dark:bg-zinc-800"
          />
        ))}
      </div>
      <div className="h-24 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="h-56 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-56 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
      </div>
    </div>
  );
}

async function DashboardContent() {
  const userId = await requireUserId();
  const data = await getDashboardData(userId);
  return <DashboardView data={data} />;
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
