"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Pencil,
  Trash2,
  Building2,
  Mail,
  Phone,
  MapPin,
  Tag,
  FileText,
  Clock,
  FolderKanban,
} from "lucide-react";
import ClientStatusBadge from "@/components/clients/ClientStatusBadge";
import ClientFormModal from "@/components/clients/ClientFormModal";
import DeleteClientDialog from "@/components/clients/DeleteClientDialog";

function formatDate(isoString) {
  if (!isoString) return "—";
  return new Date(isoString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function ClientProfileView({ client }) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <div className="space-y-6">
      {/* Back link */}
      <div>
        <Link
          href="/clients"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Clients</span>
        </Link>
      </div>

      {/* Header Card */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                {client.name}
              </h2>
              <ClientStatusBadge status={client.status} />
            </div>
            {client.company && (
              <p className="flex items-center gap-1.5 text-sm text-zinc-600 dark:text-zinc-300">
                <Building2 className="h-4 w-4 text-zinc-400" />
                <span>{client.company}</span>
              </p>
            )}
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Added {formatDate(client.createdAt)} · Updated{" "}
              {formatDate(client.updatedAt)}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3.5 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 cursor-pointer"
            >
              <Pencil className="h-4 w-4" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2 text-sm font-medium text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/70 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Contact & Project Info */}
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Client Details
            </h3>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  <Mail className="h-3.5 w-3.5" />
                  Email
                </dt>
                <dd className="text-zinc-900 dark:text-zinc-100 break-all">
                  {client.email || "—"}
                </dd>
              </div>

              <div className="space-y-1">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  <Phone className="h-3.5 w-3.5" />
                  Phone
                </dt>
                <dd className="text-zinc-900 dark:text-zinc-100">
                  {client.phone || "—"}
                </dd>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  <MapPin className="h-3.5 w-3.5" />
                  Address
                </dt>
                <dd className="text-zinc-900 dark:text-zinc-100">
                  {client.address || "—"}
                </dd>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  <FolderKanban className="h-3.5 w-3.5" />
                  Project Status
                </dt>
                <dd className="text-zinc-900 dark:text-zinc-100">
                  {client.projectStatus || "—"}
                </dd>
              </div>
            </dl>
          </div>

          {/* Notes */}
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              <FileText className="h-4 w-4" />
              Notes
            </h3>
            <p className="text-sm text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap">
              {client.notes || "No notes recorded yet."}
            </p>
          </div>
        </div>

        {/* Aliases */}
        <div className="space-y-6">
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              <Tag className="h-4 w-4" />
              Aliases
            </h3>
            {client.aliases.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {client.aliases.map((alias) => (
                  <span
                    key={alias}
                    className="inline-flex items-center rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    {alias}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                No aliases added.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Empty History Section (Module 3 will populate this) */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <Clock className="h-4 w-4" />
            History
          </h3>
          <span className="rounded-full bg-zinc-100 dark:bg-zinc-800 px-2.5 py-0.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Module 3
          </span>
        </div>

        <div className="rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center">
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            No history yet
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Interactions and quotations for {client.name} will appear here once
            Module 3 is built.
          </p>
        </div>
      </div>

      {editOpen && (
        <ClientFormModal
          key={client.id}
          isOpen={editOpen}
          onClose={() => setEditOpen(false)}
          client={client}
        />
      )}

      <DeleteClientDialog
        isOpen={deleteOpen}
        client={client}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => {
          router.push("/clients");
          router.refresh();
        }}
      />
    </div>
  );
}
