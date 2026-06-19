import type { User } from "@supabase/supabase-js";
import {
  ALL_CAMPUSES_LABEL,
  CAMPUS_NAME_BY_ID,
  ROLES,
  type Role,
} from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import type { SessionUser } from "@/types/eclearance";

const VALID_ROLES = new Set<string>(Object.values(ROLES));

function roleFromMetadata(user: User): Role | null {
  const role = user.user_metadata?.role as string | undefined;
  if (role && VALID_ROLES.has(role)) {
    return role as Role;
  }
  return null;
}

function campusFromMetadata(user: User): string {
  const direct = user.user_metadata?.campus as string | undefined;
  if (direct?.trim()) return direct.trim();

  const rawId = user.user_metadata?.campus_id;
  if (rawId !== undefined && rawId !== null) {
    const id = Number(rawId);
    if (!Number.isNaN(id)) {
      return CAMPUS_NAME_BY_ID[id] ?? "";
    }
  }
  return "";
}

/** Resolve role, campus, and name from Supabase auth user + profiles table. */
export async function resolveUserProfile(user: User): Promise<SessionUser | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  let role = roleFromMetadata(user);
  let campus = campusFromMetadata(user);
  let name =
    (user.user_metadata?.full_name as string) ??
    (user.user_metadata?.name as string) ??
    undefined;
  let office = (user.user_metadata?.office as string) ?? undefined;
  let loginId = (user.user_metadata?.login_id as string) ?? undefined;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, campus_id, full_name, office, login_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profile) {
    if (profile.role && VALID_ROLES.has(profile.role)) {
      role = profile.role as Role;
    }
    // Prefer profile.campus_id for authoritative campus assignment
    if (profile.campus_id != null) {
      campus = CAMPUS_NAME_BY_ID[profile.campus_id] ?? "";
    }
    if (profile.full_name) name = profile.full_name;
    if (profile.office) office = profile.office;
    if (profile.login_id) loginId = profile.login_id;
  }

  if (!role) {
    return null;
  }

  if (role === ROLES.SUPER_ADMIN) {
    campus = campus || ALL_CAMPUSES_LABEL;
  } else if (!campus) {
    // If campus is still not resolved for non-super-admin roles, return null
    // This prevents the session from being created with a missing campus
    return null;
  }

  if (role === ROLES.OFFICE && !office) {
    return null;
  }

  const userId =
    loginId ??
    (user.user_metadata?.student_id as string) ??
    (user.user_metadata?.ismis_id as string) ??
    (user.user_metadata?.user_id as string) ??
    user.email ??
    "";

  return {
    uid: user.id,
    userId,
    role,
    campus,
    name,
    office,
    email: user.email ?? undefined,
  };
}
