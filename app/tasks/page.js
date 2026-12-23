import { Suspense } from "react";
import { AuthGuard } from "@/components/AuthGuard";
import PlaceholderPage from "@/components/PlaceholderPage";

export default function TasksPage() {
  return (
    <Suspense fallback={null}>
      <AuthGuard>
        <PlaceholderPage
          title="Tasks"
          description="Organize follow-ups, deadlines, and smart action items linked to clients."
          moduleLabel="Planned: Module 4"
          highlights={[
            {
              title: "Smart Task List",
              detail: "Filter by status, priority, due date, or associated client.",
            },
            {
              title: "Voice Capture",
              detail: "Create tasks hands-free using Web Speech API and Gemini.",
            },
            {
              title: "Follow-up Reminders",
              detail: "Keep commitments visible so no client slips through the cracks.",
            },
          ]}
        />
      </AuthGuard>
    </Suspense>
  );
}
