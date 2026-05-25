import type { User } from "@supabase/supabase-js";
import { ROLES, type Role } from "@/lib/constants";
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

  if (!role || !campus) {
    return null;
  }

  if (role === ROLES.OFFICE && !office) {
    return null;
  }

  return {
    uid: user.id,
    email: user.email ?? "",
    role,
    campus,
    name,
    office,
  };
}
