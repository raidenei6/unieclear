import type { User } from "@supabase/supabase-js";
import { ALL_CAMPUSES_LABEL, ROLES, type Role } from "@/lib/constants";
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

/** Resolve role, campus, and name from Supabase auth user + profiles table. */
export async function resolveUserProfile(user: User): Promise<SessionUser | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  let role = roleFromMetadata(user);
  let campus = (user.user_metadata?.campus as string) ?? "";
  let name = (user.user_metadata?.name as string) ?? undefined;
  let office = (user.user_metadata?.office as string) ?? undefined;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, campus, full_name, office")
    .eq("id", user.id)
    .maybeSingle();

  if (profile) {
    if (profile.role && VALID_ROLES.has(profile.role)) {
      role = profile.role as Role;
    }
    if (profile.campus) campus = profile.campus;
    if (profile.full_name) name = profile.full_name;
    if (profile.office) office = profile.office;
  }

  if (!role) {
    return null;
  }

  if (role === ROLES.SUPER_ADMIN) {
    campus = campus || ALL_CAMPUSES_LABEL;
  } else if (!campus) {
    return null;
  }

  if (role === ROLES.OFFICE && !office) {
    return null;
  }

  const userId =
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
