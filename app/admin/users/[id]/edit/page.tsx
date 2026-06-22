import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { listOfficesDirect, listSystemsDirect, listRolesDirect } from "@/lib/supabase/queries";
import { createAdminClient } from "@/lib/supabase/admin";
import { EditUserPageView } from "./_components/edit-user-page-view";

export default async function EditUserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  
  if (!session || session.role !== "admin") {
    redirect("/admin/dashboard");
  }

  const { id } = await params;
  const assignedCampus = session!.campus;
  const offices = await listOfficesDirect(assignedCampus);
  const officeOptions = offices
    .filter((o) => o.isActive)
    .map((o) => ({ value: o.officeKey, label: o.title }));

  const systems = await listSystemsDirect(assignedCampus);
  const systemOptions = systems
    .filter((s) => s.isActive)
    .map((s) => ({ value: s.systemKey, label: s.title }));

  const roles = await listRolesDirect();
  const roleOptions = roles
    .filter((r) => r.role_key !== "super_admin")
    .map((r) => ({ value: r.role_key, label: r.display_name }));

  const supabase = createAdminClient();
  if (!supabase) {
    redirect("/admin/users");
  }

  // Fetch user details
  const { data: staffUser, error: staffError } = await supabase
    .from("staff_users")
    .select("*")
    .eq("ismis_id", parseInt(id, 10))
    .maybeSingle();

  if (staffError || !staffUser) {
    redirect("/admin/users");
  }

  // Fetch user's system access
  const { data: systemAccess, error: accessError } = await supabase
    .from("system_access")
    .select("system_id, systems!inner(system_key)")
    .eq("user_type", "staff")
    .eq("user_id", staffUser.ismis_id);

  const userSystems = (systemAccess ?? []).map((s: any) => s.systems?.system_key);

  // Fetch the user's roles from the user_roles junction table (multi-role).
  // user_roles.user_id references profiles(id) which equals staff_users.auth_user_id.
  const { data: userRoleRows } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", staffUser.auth_user_id);

  const userRoles =
    userRoleRows && userRoleRows.length > 0
      ? userRoleRows.map((r: any) => r.role)
      : staffUser.role
        ? [staffUser.role]
        : [];

  return (
    <EditUserPageView
      userId={id}
      initialData={{
        firstName: staffUser.first_name,
        lastName: staffUser.last_name,
        ismisId: staffUser.ismis_id.toString(),
        email: staffUser.email || "",
        role: staffUser.role,
        roles: userRoles,
        campus: assignedCampus,
        office: staffUser.office || "",
        systems: userSystems,
      }}
      assignedCampus={assignedCampus}
      officeOptions={officeOptions}
      systemOptions={systemOptions}
      roleOptions={roleOptions}
    />
  );
}
