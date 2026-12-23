import { Suspense } from "react";
import { getClients } from "@/lib/clients";
import ClientsView from "@/components/clients/ClientsView";

function ClientsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-28 rounded-md bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-4 w-44 rounded-md bg-zinc-200 dark:bg-zinc-800" />
        </div>
        <div className="h-10 w-28 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
      </div>
      <div className="h-16 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-64 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
    </div>
  );
}

async function ClientsContent({ searchParams }) {
  const resolved = await searchParams;
  const query = typeof resolved?.q === "string" ? resolved.q : "";
  const status = typeof resolved?.status === "string" ? resolved.status : "";
  const page = Number(resolved?.page) || 1;

  const { clients, pagination } = await getClients({
    query,
    status,
    page,
    limit: 10,
  });

  return (
    <ClientsView
      clients={clients}
      pagination={pagination}
      initialQuery={query}
      initialStatus={status}
    />
  );
}

export default function ClientsPage({ searchParams }) {
  return (
    <Suspense fallback={<ClientsSkeleton />}>
      <ClientsContent searchParams={searchParams} />
    </Suspense>
  );
}
