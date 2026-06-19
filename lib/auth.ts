import { cookies } from "next/headers";
import { DEV_SESSION_COOKIE, ROLES, type Role } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import type { SessionUser } from "@/types/eclearance";

export { ROLES };

type DevSessionPayload = {
  uid: string;
  userId: string;
  role: Role;
  campus: string;
  name?: string;
  office?: string;
  email?: string;
};

async function getDevSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(DEV_SESSION_COOKIE)?.value;
  if (!raw) return null;

  try {
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionUser | null> {
  const supabase = await createClient();

  if (supabase) {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { resolveUserProfile } = await import("@/lib/user-profile");
        const profile = await resolveUserProfile(user);
        if (profile) return profile;
        // If profile resolution failed (e.g., missing campus), log it but still try dev session
        console.warn(
          `[auth] Could not resolve profile for user ${user.id}. Checking dev session.`
        );
      }
    } catch (error) {
      console.warn(`[auth] Error resolving Supabase session:`, error);
    }
  }

  return getDevSession();
}

export async function requireSession(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) {
    console.error("[auth] requireSession failed - no session available");
    throw new Error(
      "Your session has expired. Please log in again."
    );
  }
  return session;
}

export async function setDevSession(payload: DevSessionPayload) {
  const cookieStore = await cookies();
  cookieStore.set(DEV_SESSION_COOKIE, JSON.stringify(payload), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSession() {
  const supabase = await createClient();
  if (supabase) {
    await supabase.auth.signOut();
  }

  const cookieStore = await cookies();
  cookieStore.delete(DEV_SESSION_COOKIE);
}

export function isSupabaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}
