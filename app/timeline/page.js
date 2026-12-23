import { Suspense } from "react";
import { AuthGuard } from "@/components/AuthGuard";
import PlaceholderPage from "@/components/PlaceholderPage";

export default function TimelinePage() {
  return (
    <Suspense fallback={null}>
      <AuthGuard>
        <PlaceholderPage
          title="Timeline"
          description="Chronological stream and unified search across clients, interactions, quotations, and tasks."
          moduleLabel="Planned: Module 6"
          highlights={[
            {
              title: "Unified Search",
              detail: "Find any client note, task, or quote from a single query.",
            },
            {
              title: "Activity Stream",
              detail: "Browse a clean chronological history of every touchpoint.",
            },
            {
              title: "Quick Filters",
              detail: "Narrow down events by type, date range, or client.",
            },
          ]}
        />
      </AuthGuard>
    </Suspense>
  );
}
