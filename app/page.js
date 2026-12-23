import { Suspense } from "react";
import { AuthGuard } from "@/components/AuthGuard";
import PlaceholderPage from "@/components/PlaceholderPage";

export default function DashboardPage() {
  return (
    <Suspense fallback={null}>
      <AuthGuard>
        <PlaceholderPage
          title="Dashboard"
          description="Overview of active clients, upcoming follow-ups, quotations, and daily tasks."
          moduleLabel="Planned: Module 5"
          highlights={[
            {
              title: "Pipeline Summary",
              detail: "Track active leads, client stages, and quotation totals.",
            },
            {
              title: "Today's Focus",
              detail: "Surface due tasks and high-priority client follow-ups.",
            },
            {
              title: "Recent Activity",
              detail: "Quick glance at recent interactions and AI insights.",
            },
          ]}
        />
      </AuthGuard>
    </Suspense>
  );
}
