import { Suspense } from "react";
import { AuthGuard } from "@/components/AuthGuard";
import PlaceholderPage from "@/components/PlaceholderPage";

export default function ClientsPage() {
  return (
    <Suspense fallback={null}>
      <AuthGuard>
        <PlaceholderPage
          title="Clients"
          description="Manage your personal client directory, contacts, interactions, and quotations."
          moduleLabel="Planned: Module 2"
          highlights={[
            {
              title: "Client Profiles",
              detail: "Store company details, contact info, tags, and status.",
            },
            {
              title: "Interactions & Quotes",
              detail: "Log calls, meetings, notes, and track quotation proposals.",
            },
            {
              title: "AI Client Memory",
              detail: "Recall key context and preferences before every conversation.",
            },
          ]}
        />
      </AuthGuard>
    </Suspense>
  );
}
