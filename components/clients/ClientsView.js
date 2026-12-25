"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Users,
  ChevronLeft,
  ChevronRight,
  Building2,
  Phone,
} from "lucide-react";
import ClientStatusBadge from "@/components/clients/ClientStatusBadge";
import ClientFormModal from "@/components/clients/ClientFormModal";
import DeleteClientDialog from "@/components/clients/DeleteClientDialog";

const STATUS_FILTERS = [
  { value: "", label: "All" },
  { value: "active", label: "Active" },
  { value: "lead", label: "Lead" },
  { value: "inactive", label: "Inactive" },
];

export default function ClientsView({
  clients,
  pagination,
  initialQuery = "",
  initialStatus = "",
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [deletingClient, setDeletingClient] = useState(null);

  function navigateWithParams(nextQuery, nextStatus, nextPage = 1) {
    const params = new URLSearchParams();
    const trimmed = nextQuery.trim();
    if (trimmed) params.set("q", trimmed);
    if (nextStatus) params.set("status", nextStatus);
    if (nextPage > 1) params.set("page", String(nextPage));

    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/clients?${qs}` : "/clients");
    });
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    navigateWithParams(searchInput, initialStatus, 1);
  }

  function handleStatusChange(nextStatus) {
    navigateWithParams(searchInput, nextStatus, 1);
  }

  function handleClearFilters() {
    setSearchInput("");
    navigateWithParams("", "", 1);
  }

  function openAddModal() {
    setEditingClient(null);
    setModalOpen(true);
  }

  function openEditModal(client) {
    setEditingClient(client);
    setModalOpen(true);
  }

  const hasFilters = Boolean(initialQuery || initialStatus);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Clients
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {pagination.total}{" "}
            {pagination.total === 1 ? "client" : "clients"}
            {hasFilters ? " matching filters" : " in your directory"}
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Add Client</span>
        </button>
      </div>

      {/* Search & Status Filters */}
      <div className="glass flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-xl p-4">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-1 items-center gap-2"
        >
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, company, phone, or alias..."
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 pl-9 pr-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3.5 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 disabled:opacity-50 cursor-pointer"
          >
            Search
          </button>
        </form>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter by status"
        >
          {STATUS_FILTERS.map((filter) => {
            const isActive = initialStatus === filter.value;
            return (
              <button
                key={filter.value || "all"}
                type="button"
                onClick={() => handleStatusChange(filter.value)}
                disabled={isPending}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? "bg-indigo-600 text-white"
                    : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State */}
      {clients.length === 0 ? (
        <div className="glass rounded-xl p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">
            <Users className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {hasFilters ? "No matching clients" : "No clients yet"}
          </h3>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
            {hasFilters
              ? "Try adjusting your search query or status filter."
              : "Add your first client to start tracking contacts, aliases, and project status."}
          </p>
          <div className="mt-5">
            {hasFilters ? (
              <button
                type="button"
                onClick={handleClearFilters}
                className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 cursor-pointer"
              >
                Clear filters
              </button>
            ) : (
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add Client</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div
          className={`space-y-4 transition-opacity ${
            isPending ? "opacity-60" : "opacity-100"
          }`}
        >
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto glass rounded-xl">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/40 text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">Client</th>
                  <th className="px-5 py-3.5">Company</th>
                  <th className="px-5 py-3.5">Phone</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Project Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {clients.map((client) => (
                  <tr
                    key={client.id}
                    onClick={(e) => {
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
                      const href = `/clients/${client.id}`;
                      if (e.metaKey || e.ctrlKey) {
                        window.open(href, "_blank", "noopener,noreferrer");
                      } else {
                        router.push(href);
                      }
                    }}
                    className="cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="px-5 py-4">
                      <Link
                        href={`/clients/${client.id}`}
                        className="font-medium text-zinc-900 dark:text-zinc-100 hover:text-indigo-600 dark:hover:text-indigo-400"
                      >
                        {client.name}
                      </Link>
                      {client.aliases.length > 0 && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate max-w-56">
                          aka {client.aliases.join(", ")}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-zinc-600 dark:text-zinc-300">
                      {client.company || "—"}
                    </td>
                    <td className="px-5 py-4 text-zinc-600 dark:text-zinc-300">
                      {client.phone || "—"}
                    </td>
                    <td className="px-5 py-4">
                      <ClientStatusBadge status={client.status} />
                    </td>
                    <td className="px-5 py-4 text-zinc-600 dark:text-zinc-300 max-w-56 truncate">
                      {client.projectStatus || "—"}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(client)}
                          className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                          aria-label={`Edit ${client.name}`}
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingClient(client)}
                          className="p-1.5 rounded-md text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:text-zinc-400 dark:hover:text-red-400 dark:hover:bg-red-950/40 cursor-pointer"
                          aria-label={`Delete ${client.name}`}
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {clients.map((client) => (
              <div
                key={client.id}
                className="relative glass glass-hover rounded-xl p-4 space-y-3 cursor-pointer hover:bg-zinc-800/40 transition-colors"
              >
                <Link
                  href={`/clients/${client.id}`}
                  aria-label={`Open ${client.name}`}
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
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/clients/${client.id}`}
                      className="relative z-10 font-semibold text-base text-zinc-900 dark:text-zinc-100 hover:text-indigo-600 dark:hover:text-indigo-400 block truncate"
                    >
                      {client.name}
                    </Link>
                    {client.aliases.length > 0 && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                        aka {client.aliases.join(", ")}
                      </p>
                    )}
                  </div>
                  <ClientStatusBadge status={client.status} />
                </div>

                <div className="space-y-1 text-xs text-zinc-600 dark:text-zinc-300">
                  {client.company && (
                    <div className="flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                      <span className="truncate">{client.company}</span>
                    </div>
                  )}
                  {client.phone && (
                    <div className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                      <span>{client.phone}</span>
                    </div>
                  )}
                  {client.projectStatus && (
                    <p className="text-zinc-500 dark:text-zinc-400 pt-1">
                      Project: {client.projectStatus}
                    </p>
                  )}
                </div>

                <div className="relative z-10 flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  <Link
                    href={`/clients/${client.id}`}
                    className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    View profile
                  </Link>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(client)}
                      className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                      aria-label={`Edit ${client.name}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingClient(client)}
                      className="p-1.5 rounded-md text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:text-zinc-400 dark:hover:text-red-400 dark:hover:bg-red-950/40 cursor-pointer"
                      aria-label={`Delete ${client.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="glass flex items-center justify-between rounded-xl px-4 py-3 text-sm">
              <p className="text-zinc-500 dark:text-zinc-400">
                Page{" "}
                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                  {pagination.page}
                </span>{" "}
                of{" "}
                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                  {pagination.totalPages}
                </span>
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1 || isPending}
                  onClick={() =>
                    navigateWithParams(
                      initialQuery,
                      initialStatus,
                      pagination.page - 1
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages || isPending}
                  onClick={() =>
                    navigateWithParams(
                      initialQuery,
                      initialStatus,
                      pagination.page + 1
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {modalOpen && (
        <ClientFormModal
          key={editingClient?.id || "new-client"}
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          client={editingClient}
        />
      )}

      <DeleteClientDialog
        isOpen={Boolean(deletingClient)}
        client={deletingClient}
        onClose={() => setDeletingClient(null)}
        onDeleted={() => router.refresh()}
      />
    </div>
  );
}
