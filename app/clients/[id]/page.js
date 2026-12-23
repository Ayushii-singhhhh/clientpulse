import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireUserId } from "@/lib/auth";
import { getClientById } from "@/lib/clients";
import { listClientInteractions } from "@/lib/services/interactions";
import { listClientQuotations } from "@/lib/services/quotations";
import { listTasks } from "@/lib/services/tasks";
import { computeClientMemoryFingerprint } from "@/lib/services/client-memory";
import ClientProfileView from "@/components/clients/ClientProfileView";

export const maxDuration = 60;

function ClientProfileSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-5 w-32 rounded-md bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-40 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="h-36 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-36 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
      </div>
      <div className="h-56 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
    </div>
  );
}

async function ClientProfileContent({ params, searchParams }) {
  const [{ id }, resolvedSearch] = await Promise.all([params, searchParams]);
  const userId = await requireUserId();
  const client = await getClientById(id);

  if (!client) {
    notFound();
  }

  const [interactions, quotations, tasks] = await Promise.all([
    listClientInteractions(userId, id),
    listClientQuotations(userId, id),
    listTasks(userId, { clientId: id }),
  ]);

  const currentFingerprint = computeClientMemoryFingerprint({
    client,
    interactions,
    quotations,
    tasks,
  });

  const isAiSummaryOutdated = Boolean(
    client.aiSummary &&
      client.aiSummary.dataFingerprint !== currentFingerprint
  );

  const initialTab =
    typeof resolvedSearch?.tab === "string" ? resolvedSearch.tab : "overview";

  return (
    <ClientProfileView
      key={`${client.id}-${initialTab}`}
      client={client}
      interactions={interactions}
      quotations={quotations}
      tasks={tasks}
      initialNowIso={new Date().toISOString()}
      initialTab={initialTab}
      isAiSummaryOutdated={isAiSummaryOutdated}
    />
  );
}

export default function ClientProfilePage({ params, searchParams }) {
  return (
    <Suspense fallback={<ClientProfileSkeleton />}>
      <ClientProfileContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
