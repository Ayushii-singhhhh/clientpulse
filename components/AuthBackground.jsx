"use client";

import { useSyncExternalStore } from "react";
import CursorGrid from "@/components/ui/CursorGrid";

function subscribeMaxWidth767(callback) {
  const mq = window.matchMedia("(max-width: 767px)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getIsMaxWidth767() {
  return window.matchMedia("(max-width: 767px)").matches;
}

export default function AuthBackground({ children }) {
  const isMobile = useSyncExternalStore(
    subscribeMaxWidth767,
    getIsMaxWidth767,
    () => false
  );

  return (
    <div className="relative min-h-dvh w-full overflow-hidden bg-slate-950 flex items-center justify-center px-4 pt-[calc(3rem+env(safe-area-inset-top))] pb-[calc(3rem+env(safe-area-inset-bottom))]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
      >
        <CursorGrid
          cellSize={isMobile ? 48 : 60}
          color="#6366f1"
          gridOpacity={0.1}
          spotlight={0.6}
          clickPulse={true}
          ambient={isMobile ? 0.35 : 0}
          dpr={isMobile ? 1.5 : undefined}
        />
      </div>

      <div className="relative z-10 w-full max-w-md">{children}</div>
    </div>
  );
}
