import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireUserId } from "@/lib/auth";
import { getClientById } from "@/lib/clients";
import { listClientInteractions } from "@/lib/services/interactions";
import { listClientQuotations } from "@/lib/services/quotations";
import { listTasks } from "@/lib/services/tasks";
import ClientProfileView from "@/components/clients/ClientProfileView";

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

async function ClientProfileContent({ params }) {
  const { id } = await params;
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

  return (
    <ClientProfileView
      client={client}
      interactions={interactions}
      quotations={quotations}
      tasks={tasks}
      initialNowIso={new Date().toISOString()}
    />
  );
}

export default function ClientProfilePage({ params }) {
  return (
    <Suspense fallback={<ClientProfileSkeleton />}>
      <ClientProfileContent params={params} />
    </Suspense>
  );
}
