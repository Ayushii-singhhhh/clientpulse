import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getClientById } from "@/lib/clients";
import ClientProfileView from "@/components/clients/ClientProfileView";

function ClientProfileSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-5 w-32 rounded-md bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-32 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 h-56 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-56 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
      </div>
      <div className="h-44 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
    </div>
  );
}

async function ClientProfileContent({ params }) {
  const { id } = await params;
  const client = await getClientById(id);

  if (!client) {
    notFound();
  }

  return <ClientProfileView client={client} />;
}

export default function ClientProfilePage({ params }) {
  return (
    <Suspense fallback={<ClientProfileSkeleton />}>
      <ClientProfileContent params={params} />
    </Suspense>
  );
}
