"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Search, X, Loader2, Users, MessageSquare, IndianRupee, CheckSquare } from "lucide-react";
import { formatINR } from "@/lib/dates";

export default function GlobalSearch() {
  const containerRef = useRef(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState({
    clients: [],
    interactions: [],
    quotations: [],
    tasks: [],
  });

  useEffect(() => {
    function handleClickOutside(event) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          throw new Error("Search failed");
        }
        const data = await res.json();
        setResults({
          clients: data.clients || [],
          interactions: data.interactions || [],
          quotations: data.quotations || [],
          tasks: data.tasks || [],
        });
      } catch (err) {
        if (err?.name !== "AbortError") {
          setError("Unable to search right now.");
        }
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const trimmedQuery = query.trim();
  const hasMinChars = trimmedQuery.length >= 2;
  const totalCount =
    results.clients.length +
    results.interactions.length +
    results.quotations.length +
    results.tasks.length;

  function handleSelect() {
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative flex-1 min-w-0 max-w-xs sm:flex-initial sm:w-56 md:w-72">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
        <input
          type="search"
          value={query}
          onFocus={() => {
            if (hasMinChars) setOpen(true);
          }}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            setOpen(val.trim().length >= 2);
          }}
          placeholder="Search clients, tasks, quotes..."
          aria-label="Global search"
          className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 pl-9 pr-8 py-1.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setOpen(false);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && hasMinChars && (
        <div className="absolute right-0 sm:left-0 sm:right-auto mt-2 w-[calc(100vw-2rem)] max-w-sm sm:w-96 max-h-[70vh] overflow-y-auto rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 shadow-lg z-50 p-2 space-y-2">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-zinc-500 dark:text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Searching...</span>
            </div>
          ) : error ? (
            <p className="py-4 text-center text-xs text-red-600 dark:text-red-400">
              {error}
            </p>
          ) : totalCount === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No results found for &ldquo;{trimmedQuery}&rdquo;
            </p>
          ) : (
            <>
              {results.clients.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Users className="h-3 w-3" />
                    Clients
                  </p>
                  <ul className="space-y-0.5">
                    {results.clients.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          onClick={handleSelect}
                          className="block rounded-lg px-2.5 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {item.name}
                          </p>
                          {item.company && (
                            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                              {item.company}
                            </p>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {results.interactions.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <MessageSquare className="h-3 w-3" />
                    Interactions &amp; Requirements
                  </p>
                  <ul className="space-y-0.5">
                    {results.interactions.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          onClick={handleSelect}
                          className="block rounded-lg px-2.5 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {item.title}
                          </p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 capitalize truncate">
                            {item.type} · {item.clientName}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {results.quotations.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <IndianRupee className="h-3 w-3" />
                    Quotations
                  </p>
                  <ul className="space-y-0.5">
                    {results.quotations.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          onClick={handleSelect}
                          className="block rounded-lg px-2.5 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                              {item.title}
                            </p>
                            <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 shrink-0">
                              {formatINR(item.amount)}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 capitalize truncate">
                            {item.status} · {item.clientName}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {results.tasks.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <CheckSquare className="h-3 w-3" />
                    Tasks
                  </p>
                  <ul className="space-y-0.5">
                    {results.tasks.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          onClick={handleSelect}
                          className="block rounded-lg px-2.5 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {item.title}
                          </p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 capitalize truncate">
                            {item.status.replace("_", " ")}
                            {item.clientName ? ` · ${item.clientName}` : ""}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
