import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { GuestGuard } from "@/components/AuthGuard";
import RegisterForm from "@/components/RegisterForm";

async function RegisterContent() {
  await connection();
  if (process.env.ALLOW_REGISTRATION !== "true") {
    redirect("/login");
  }

  return (
    <GuestGuard>
      <RegisterForm />
    </GuestGuard>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-zinc-50 dark:bg-zinc-950" />}
    >
      <RegisterContent />
    </Suspense>
  );
}
