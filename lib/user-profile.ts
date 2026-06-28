import type { User } from "@supabase/supabase-js";
import {
  ALL_CAMPUSES_LABEL,
  CAMPUS_NAME_BY_ID,
  ROLES,
  type Role,
} from "@/lib/constants";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { SessionUser } from "@/types/eclearance";

const VALID_ROLES = new Set<string>(Object.values(ROLES));

// Roles that actually have a dashboard route built today. A multi-role user is
// routed to the highest-priority one they hold so they never land on a
// not-yet-built dashboard (which 404s). Office wins for clearance system,
// then countersigner as a secondary role.
const ROUTABLE_ROLE_PRIORITY: readonly Role[] = [
  ROLES.OFFICE,
  ROLES.COUNTERSIGNER,
  ROLES.REGISTRAR,
  ROLES.ADMIN,
];

/**
 * Role/campus/office/name resolved from the user-management tables
 * (`users`, `user_roles`). These are the source of truth that
 * the admin "Create User" flow populates; `profiles` and auth metadata are only
 * fallbacks. Read with the service-role client so RLS can never hide the row.
 */
type NewTableIdentity = {
  roles: string[];
  primaryRole: string | null;
  campus: string;
  office?: string;
  name?: string;
  loginId?: string;
  designation?: string;
};

async function resolveFromNewTables(user: User): Promise<NewTableIdentity | null> {
  const admin = createAdminClient();
  if (!admin) return null;

  // `users.auth_user_id` and `user_roles.user_id`
  // all point at the auth identity (profiles.id === auth user id).
  const [usersRes, rolesRes, designationsRes, officesRes, countersignerRes] = await Promise.all([
    admin
      .from("users")
      .select("user_id, username, email, role, first_name, middle_name, last_name, campus_id, office, ismis_id, designation_id")
      .eq("auth_user_id", user.id)
      .maybeSingle(),
    admin.from("user_roles").select("role").eq("user_id", user.id),
    admin.from("designations").select("designation_id, display_name"),
    admin.from("offices").select("office_key, title"),
    admin.from("users").select("ismis_id").eq("auth_user_id", user.id).maybeSingle(),
  ]);

  const userRow = usersRes.data;
  const roleRows = rolesRes.data ?? [];
  const designations = designationsRes.data ?? [];
  const offices = officesRes.data ?? [];
  const countersignerUser = countersignerRes.data;

  // No row in any of the new tables — let the caller fall back to profiles.
  if (!userRow && roleRows.length === 0) {
    return null;
  }

  // Check if user is assigned as a countersigner
  let isCountersigner = false;
  if (countersignerUser?.ismis_id) {
    const { data: countersignerAssignments } = await admin
      .from("office_countersigners")
      .select("id")
      .eq("staff_ismis_id", countersignerUser.ismis_id)
      .limit(1);
    isCountersigner = (countersignerAssignments?.length ?? 0) > 0;
  }

  // Build designation map
  const designationMap = new Map(
    designations.map((d) => [d.designation_id, d.display_name])
  );
  const designationName = userRow?.designation_id
    ? designationMap.get(userRow.designation_id)
    : undefined;

  // Build office map to get title from office key
  const officeMap = new Map(
    offices.map((o) => [o.office_key, o.title])
  );
  const officeTitle = userRow?.office
    ? officeMap.get(userRow.office)
    : undefined;

  // Map designation to role - designation takes priority for routing
  let roleFromDesignation: string | null = null;
  if (designationName) {
    const normalizedDesignation = designationName.toLowerCase();
    if (normalizedDesignation.includes("registrar")) {
      roleFromDesignation = "registrar";
    } else if (normalizedDesignation.includes("admin")) {
      roleFromDesignation = "admin";
    } else {
      // Other designations (Head, Director, Staff, etc.) map to office
      roleFromDesignation = "office";
    }
  }

  // Union of every role the user holds across the new tables.
  const roleSet = new Set<string>();
  for (const r of roleRows) {
    if (VALID_ROLES.has(r.role as string)) roleSet.add(r.role as string);
  }
  if (userRow?.role && VALID_ROLES.has(userRow.role)) roleSet.add(userRow.role);
  // Add role from designation if valid
  if (roleFromDesignation && VALID_ROLES.has(roleFromDesignation)) {
    roleSet.add(roleFromDesignation);
  }
  // Add countersigner role if assigned
  if (isCountersigner) {
    roleSet.add(ROLES.COUNTERSIGNER);
  }
  const roles = [...roleSet];

  // Primary role drives which dashboard the user lands on. Designation-based role
  // takes priority, then pick the highest routable role they hold (office > registrar > admin)
  // so a multi-role user never gets redirected to a dashboard that hasn't been built yet.
  const primaryRole =
    (roleFromDesignation && VALID_ROLES.has(roleFromDesignation) ? roleFromDesignation : null) ??
    ROUTABLE_ROLE_PRIORITY.find((r) => roleSet.has(r)) ??
    (userRow?.role && VALID_ROLES.has(userRow.role) ? userRow.role : null) ??
    roles[0] ??
    null;

  const campus =
    userRow?.campus_id != null
      ? CAMPUS_NAME_BY_ID[userRow.campus_id] ?? ""
      : "";

  const fullName =
    userRow?.first_name || userRow?.last_name
      ? `${userRow.first_name ?? ""} ${userRow.middle_name ? userRow.middle_name + " " : ""}${userRow.last_name ?? ""}`.trim()
      : undefined;

  return {
    roles: roles.length > 0 ? roles : primaryRole ? [primaryRole] : [],
    primaryRole,
    campus,
    office: userRow?.office as string | undefined ?? undefined,
    name: fullName || undefined,
    designation: designationName,
    // System-access checks key off the numeric ISMIS id, so prefer it.
    loginId: userRow?.ismis_id != null ? String(userRow.ismis_id) : userRow?.username ?? undefined,
  };
}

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

  // Every role the user holds (one-to-many). Seeded from metadata, then filled
  // by the user-management tables / profiles below.
  const roleSet = new Set<Role>();
  if (role) roleSet.add(role);

  // Primary source of truth: the user-management tables that the admin
  // "Create User" flow writes (users / user_roles). `profiles`
  // and auth metadata below are only fallbacks for accounts that predate them.
  const identity = await resolveFromNewTables(user);
  let designation: string | undefined;
  if (identity) {
    if (identity.primaryRole) role = identity.primaryRole as Role;
    if (identity.campus) campus = identity.campus;
    if (identity.office) office = identity.office;
    if (identity.name) name = identity.name;
    if (identity.loginId) loginId = identity.loginId;
    if (identity.designation) designation = identity.designation;
    for (const r of identity.roles) {
      if (VALID_ROLES.has(r)) roleSet.add(r as Role);
    }
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, campus_id, full_name, office, login_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profile) {
    // Only fill gaps the new tables didn't already resolve — they win.
    if (!role && profile.role && VALID_ROLES.has(profile.role)) {
      role = profile.role as Role;
    }
    if (profile.role && VALID_ROLES.has(profile.role)) {
      roleSet.add(profile.role as Role);
    }
    if (!campus && profile.campus_id != null) {
      campus = CAMPUS_NAME_BY_ID[profile.campus_id] ?? "";
    }
    if (!name && profile.full_name) name = profile.full_name;
    if (!office && profile.office) office = profile.office;
    if (!loginId && profile.login_id) loginId = profile.login_id;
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

  // `role` is guaranteed set here; make sure it's part of the roles set.
  roleSet.add(role);

  return {
    uid: user.id,
    userId,
    role,
    roles: [...roleSet],
    campus,
    name,
    office,
    email: user.email ?? undefined,
    designation,
  };
}
