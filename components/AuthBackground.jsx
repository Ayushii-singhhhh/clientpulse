"use client";

import { useSyncExternalStore } from "react";
import { Boxes } from "@/components/ui/background-boxes";

function subscribeToViewportAndMotion(callback) {
  const desktopMq = window.matchMedia("(min-width: 768px)");
  const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");

  desktopMq.addEventListener("change", callback);
  motionMq.addEventListener("change", callback);

  return () => {
    desktopMq.removeEventListener("change", callback);
    motionMq.removeEventListener("change", callback);
  };
}

function getShouldAnimateBoxes() {
  const isDesktop = window.matchMedia("(min-width: 768px)").matches;
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  return isDesktop && !prefersReducedMotion;
}

export default function AuthBackground({ children }) {
  const showInteractiveBoxes = useSyncExternalStore(
    subscribeToViewportAndMotion,
    getShouldAnimateBoxes,
    () => false
  );

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-slate-950 flex items-center justify-center px-4 py-12">
      {showInteractiveBoxes ? (
        <Boxes />
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(99,102,241,0.16),transparent_60%)]"
        />
      )}

      {/* Soft radial fade behind the centered card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 h-full w-full bg-[radial-gradient(ellipse_at_center,rgba(2,6,23,0.78)_0%,rgba(2,6,23,0.38)_38%,transparent_72%)]"
      />

      {/* Centered auth content; pointer-events-none on wrapper so empty areas hover */}
      <div className="relative z-20 w-full max-w-md pointer-events-none">
        {children}
      </div>
    </div>
  );
}
