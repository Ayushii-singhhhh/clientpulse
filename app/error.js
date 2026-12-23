"use client";

import { AlertCircle } from "lucide-react";

export default function DashboardError({ error, reset }) {
  return (
    <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-zinc-900 p-8 text-center space-y-4">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400">
        <AlertCircle className="h-6 w-6" />
      </div>
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          Unable to load dashboard
        </h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
          {error?.message ||
            "A database or network error occurred while loading your dashboard."}
        </p>
      </div>
      <button
        type="button"
        onClick={() => reset()}
        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 cursor-pointer"
      >
        Try again
      </button>
    </div>
  );
}
