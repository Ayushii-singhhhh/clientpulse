import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";

/**
 * Return the authenticated user from the current session, or null if logged out.
 * @returns {Promise<{ id: string, name?: string | null, email?: string | null } | null>}
 */
export async function getCurrentUser() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }
  return session.user;
}

/**
 * Return the current authenticated user's ID, or null if logged out.
 * Use this in API routes and server helpers to scope database queries by userId.
 * @returns {Promise<string | null>}
 */
export async function getCurrentUserId() {
  const user = await getCurrentUser();
  return user?.id ?? null;
}

/**
 * Require an authenticated user in Server Components / Server Actions.
 * Redirects to /login if no valid session exists.
 * @returns {Promise<string>}
 */
export async function requireUserId() {
  const userId = await getCurrentUserId();
  if (!userId) {
    redirect("/login");
  }
  return userId;
}
