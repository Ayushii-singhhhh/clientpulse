"use client";

import { useState, useEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  CheckSquare,
  Clock,
  Menu,
  X,
  Activity,
  LogOut,
  Mic,
  CheckCircle2,
} from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { undoVoiceCommandAction } from "@/app/actions/voice";
import GlobalSearch from "@/components/GlobalSearch";
import VoicePanel from "@/components/VoicePanel";
import CursorGrid from "@/components/ui/CursorGrid";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/timeline", label: "Timeline", icon: Clock },
];

const AUTH_PATHS = new Set(["/login", "/register"]);

function getPageTitle(pathname) {
  const match = NAV_ITEMS.find((item) =>
    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
  );
  return match ? match.label : "ClientPulse";
}

function getInitials(name) {
  if (!name) return "CP";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function subscribeMaxWidth767(callback) {
  const mq = window.matchMedia("(max-width: 767px)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getIsMaxWidth767() {
  return window.matchMedia("(max-width: 767px)").matches;
}

export default function AppShell({ children, user = null }) {
  const pathname = usePathname();
  const router = useRouter();
  const mainRef = useRef(null);
  const voicePanelRef = useRef(null);
  const toastTimerRef = useRef(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceToast, setVoiceToast] = useState(null);
  const [undoing, setUndoing] = useState(false);
  const isMobile = useSyncExternalStore(
    subscribeMaxWidth767,
    getIsMaxWidth767,
    () => false
  );

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  }, [pathname]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  function showVoiceToast(payload) {
    const toastObj =
      typeof payload === "string"
        ? { message: payload, undoPayload: null, durationMs: 3000 }
        : payload;
    setVoiceToast(toastObj);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setVoiceToast(null);
      toastTimerRef.current = null;
    }, toastObj.durationMs || 10000);
  }

  async function handleUndoVoice() {
    if (!voiceToast?.undoPayload || undoing) return;
    setUndoing(true);
    try {
      const res = await undoVoiceCommandAction(voiceToast.undoPayload);
      if (res?.success) {
        if (toastTimerRef.current) {
          clearTimeout(toastTimerRef.current);
          toastTimerRef.current = null;
        }
        setVoiceToast({
          message: "Undone — voice records removed.",
          undoPayload: null,
          durationMs: 3000,
        });
        toastTimerRef.current = setTimeout(() => {
          setVoiceToast(null);
          toastTimerRef.current = null;
        }, 3000);
        router.refresh();
      }
    } finally {
      setUndoing(false);
    }
  }

  if (AUTH_PATHS.has(pathname)) {
    return <>{children}</>;
  }

  const pageTitle = getPageTitle(pathname);
  const initials = getInitials(user?.name);

  return (
    <div className="relative h-dvh overflow-hidden flex pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      >
        <div className="absolute -top-36 -left-28 h-[34rem] w-[34rem] rounded-full bg-[radial-gradient(circle,rgba(99,102,241,0.14)_0%,transparent_70%)]" />
        <div className="absolute -bottom-40 -right-24 h-[38rem] w-[38rem] rounded-full bg-[radial-gradient(circle,rgba(139,92,246,0.12)_0%,transparent_70%)]" />
        <CursorGrid
          cellSize={isMobile ? 48 : 60}
          color="#6366f1"
          gridOpacity={0.05}
          fillOpacity={0.04}
          spotlight={0.35}
          radius={120}
          clickPulse={false}
          intro={false}
          ambient={isMobile ? 0.35 : 0}
          dpr={isMobile ? 1.5 : undefined}
        />
      </div>

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-zinc-950/50 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] flex flex-col border-r border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 glass-sidebar transition-transform duration-200 ease-in-out lg:static lg:z-10 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Sidebar navigation"
      >
        {/* Brand */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <Link
            href="/"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5 font-semibold tracking-tight"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
              <Activity className="h-4 w-4" />
            </span>
            <span className="text-base text-zinc-900 dark:text-zinc-100">
              ClientPulse
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const isActive =
              href === "/" ? pathname === "/" : pathname.startsWith(href);

            return (
              <Link
                key={href}
                href={href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                    : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800/70"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? "text-indigo-600 dark:text-indigo-400"
                      : "text-zinc-400 dark:text-zinc-500"
                  }`}
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Sidebar footer */}
        <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="rounded-lg bg-zinc-100 dark:bg-zinc-800/70 px-3 py-2.5">
            <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Personal CRM
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
              Workspace · IST
            </p>
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0 min-h-0">
        {/* Top bar */}
        <header className="relative z-20 min-h-16 pt-[env(safe-area-inset-top)] flex items-center justify-between gap-2 sm:gap-4 px-4 sm:px-6 lg:px-8 glass-header shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="p-2 -ml-2 rounded-md text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="hidden sm:block text-base sm:text-lg font-semibold tracking-tight truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {user && (
              <>
                <GlobalSearch />

                <button
                  type="button"
                  onClick={() => {
                    setVoiceOpen(true);
                    voicePanelRef.current?.startListening();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 transition-colors cursor-pointer"
                  aria-label="Open voice command"
                  title="Voice command"
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Voice</span>
                </button>

                <div className="flex items-center gap-2.5">
                  <div
                    className="h-8 w-8 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-xs font-semibold border border-indigo-200 dark:border-indigo-800"
                    title={user.email || user.name || "User"}
                  >
                    {initials}
                  </div>
                  <span className="hidden sm:inline text-sm font-medium text-zinc-700 dark:text-zinc-200 max-w-40 truncate">
                    {user.name}
                  </span>
                </div>

                <form action={logoutAction}>
                  <button
                    type="submit"
                    aria-label="Logout"
                    title="Logout"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Logout</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </header>

        {/* Page content */}
        <main
          ref={mainRef}
          className="flex-1 min-h-0 overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-6 lg:p-8"
        >
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>

      {user && (
        <VoicePanel
          ref={voicePanelRef}
          isOpen={voiceOpen}
          onClose={() => setVoiceOpen(false)}
          onSavedSuccess={showVoiceToast}
        />
      )}

      {voiceToast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-md z-50 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white/95 dark:bg-zinc-900/95 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-300 shadow-lg"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
            <span className="truncate sm:whitespace-normal">
              {voiceToast.message}
            </span>
          </div>
          {voiceToast.undoPayload && (
            <button
              type="button"
              onClick={handleUndoVoice}
              disabled={undoing}
              className="shrink-0 rounded-md border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900 disabled:opacity-50 cursor-pointer"
            >
              {undoing ? "Undoing..." : "Undo"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
