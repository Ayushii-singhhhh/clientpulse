const STATUS_STYLES = {
  active:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60",
  lead: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60",
  inactive:
    "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700",
};

const STATUS_LABELS = {
  active: "Active",
  lead: "Lead",
  inactive: "Inactive",
};

export default function ClientStatusBadge({ status }) {
  const normalized = STATUS_STYLES[status] ? status : "active";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[normalized]}`}
    >
      {STATUS_LABELS[normalized]}
    </span>
  );
}
