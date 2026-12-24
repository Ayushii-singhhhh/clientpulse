"use client";

import { useSyncExternalStore } from "react";
import CursorGrid from "@/components/ui/CursorGrid";

function subscribeMinWidth768(callback) {
  const mq = window.matchMedia("(min-width: 768px)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getIsMinWidth768() {
  return window.matchMedia("(min-width: 768px)").matches;
}

export default function AuthBackground({ children }) {
  const showCursorGrid = useSyncExternalStore(
    subscribeMinWidth768,
    getIsMinWidth768,
    () => false
  );

  return (
    <div className="relative min-h-dvh w-full overflow-hidden bg-slate-950 flex items-center justify-center px-4 pt-[calc(3rem+env(safe-area-inset-top))] pb-[calc(3rem+env(safe-area-inset-bottom))]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
      >
        {showCursorGrid ? (
          <CursorGrid
            cellSize={60}
            color="#6366f1"
            gridOpacity={0.1}
            spotlight={0.6}
            clickPulse={true}
          />
        ) : (
          <div className="h-full w-full bg-[radial-gradient(circle_at_top,rgba(99,102,241,0.16),transparent_60%)]" />
        )}
      </div>

      <div className="relative z-10 w-full max-w-md">{children}</div>
    </div>
  );
}
