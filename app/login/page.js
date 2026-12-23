import { Suspense } from "react";
import { GuestGuard } from "@/components/AuthGuard";
import LoginForm from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-zinc-50 dark:bg-zinc-950" />}
    >
      <GuestGuard>
        <LoginForm />
      </GuestGuard>
    </Suspense>
  );
}
