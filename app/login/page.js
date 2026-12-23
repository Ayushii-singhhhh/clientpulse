import { Suspense } from "react";
import { connection } from "next/server";
import { GuestGuard } from "@/components/AuthGuard";
import LoginForm from "@/components/LoginForm";

async function LoginContent() {
  await connection();
  const allowRegistration = process.env.ALLOW_REGISTRATION === "true";

  return (
    <GuestGuard>
      <LoginForm allowRegistration={allowRegistration} />
    </GuestGuard>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-zinc-50 dark:bg-zinc-950" />}
    >
      <LoginContent />
    </Suspense>
  );
}
