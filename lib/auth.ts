import { cookies } from "next/headers";
import { DEV_SESSION_COOKIE, ROLES, type Role } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import type { SessionUser } from "@/types/eclearance";

export { ROLES };

type DevSessionPayload = {
  uid: string;
  userId: string;
  role: Role;
  roles?: Role[];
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
    const parsed = JSON.parse(raw) as SessionUser;
    // Backfill `roles` for sessions written before the one-to-many change.
    if (!Array.isArray(parsed.roles) || parsed.roles.length === 0) {
      parsed.roles = [parsed.role];
    }

    // Check if this is a magic link session and if it has expired
    if (parsed.magicLinkExpiresAt) {
      const expiresAt = new Date(parsed.magicLinkExpiresAt);
      if (expiresAt < new Date()) {
        // Magic link session has expired, clear it
        cookieStore.delete(DEV_SESSION_COOKIE);
        return null;
      }
    }

    return parsed;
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

/**
 * One-to-many aware role check. Returns true if the user holds `role` among
 * any of their roles — not just their primary/landing role. Falls back to the
 * single `role` for sessions written before the roles array existed.
 */
export function hasRole(
  session: SessionUser | null | undefined,
  role: Role
): boolean {
  if (!session) return false;
  return session.roles?.includes(role) ?? session.role === role;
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
  // Always persist a `roles` array so the session is one-to-many aware, even
  // for callers that only pass the single primary `role`.
  const toStore = {
    ...payload,
    roles: payload.roles && payload.roles.length > 0 ? payload.roles : [payload.role],
  };
  cookieStore.set(DEV_SESSION_COOKIE, JSON.stringify(toStore), {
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
