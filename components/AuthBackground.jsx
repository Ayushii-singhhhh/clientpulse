"use client";

import CursorGrid from "@/components/ui/CursorGrid";

export default function AuthBackground({ children }) {
  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-slate-950 flex items-center justify-center px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
      >
        <CursorGrid
          cellSize={60}
          color="#6366f1"
          gridOpacity={0.1}
          spotlight={0.6}
          clickPulse={true}
        />
      </div>

      <div className="relative z-10 w-full max-w-md">{children}</div>
    </div>
  );
}
