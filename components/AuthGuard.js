import { redirect } from "next/navigation";
import { getCurrentUser, requireUserId } from "@/lib/auth";

export async function AuthGuard({ children }) {
  await requireUserId();
  return children;
}

export async function GuestGuard({ children }) {
  const user = await getCurrentUser();
  if (user) {
    redirect("/");
  }
  return children;
}
