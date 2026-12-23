import { Suspense } from "react";
import { GuestGuard } from "@/components/AuthGuard";
import RegisterForm from "@/components/RegisterForm";

export default function RegisterPage() {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-zinc-50 dark:bg-zinc-950" />}
    >
      <GuestGuard>
        <RegisterForm />
      </GuestGuard>
    </Suspense>
  );
}
