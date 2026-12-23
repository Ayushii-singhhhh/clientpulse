export default function PlaceholderPage({
  title,
  description,
  moduleLabel,
  highlights = [],
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {title}
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {description}
          </p>
        </div>
        {moduleLabel && (
          <span className="inline-flex self-start sm:self-auto items-center rounded-full bg-zinc-100 dark:bg-zinc-800 px-3 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700">
            {moduleLabel}
          </span>
        )}
      </div>

      <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/60 p-8 sm:p-10 text-center">
        <div className="mx-auto max-w-md space-y-3">
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {title} workspace is ready
          </p>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            This placeholder page is wired into the ClientPulse app shell. Core
            functionality will be added in its dedicated build module.
          </p>
        </div>

        {highlights.length > 0 && (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
            {highlights.map((item) => (
              <div
                key={item.title}
                className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 p-4"
              >
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {item.title}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
