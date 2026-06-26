import { redirect } from "next/navigation";
import { getSession, hasRole } from "@/lib/auth";
import { listOfficesDirect, listSystemsDirect, listRolesDirect, listDepartmentsDirect, listDesignationsDirect } from "@/lib/supabase/queries";
import { createAdminClient } from "@/lib/supabase/admin";
import { EditUserPageView } from "./_components/edit-user-page-view";

export default async function EditUserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  
  if (!session || !hasRole(session, "admin")) {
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

  const departments = await listDepartmentsDirect(assignedCampus);
  const departmentOptions = departments
    .filter((d) => d.isActive)
    .map((d) => ({ value: d.id, label: d.title }));

  const designations = await listDesignationsDirect();
  const designationOptions = designations
    .filter((d) => d.is_active)
    .map((d) => ({ 
      value: String(d.designation_id), 
      label: String(d.display_name),
      key: d.designation_key 
    }));

  const supabase = createAdminClient();
  if (!supabase) {
    redirect("/admin/users");
  }

  // Fetch postgraduate education titles
  const { data: postgraduateTitles } = await supabase
    .from("postgraduate_education_titles")
    .select("id, title");
  const postgraduateEducationOptions = (postgraduateTitles ?? [])
    .map((t) => ({ value: t.id.toString(), label: t.title }));

  // Fetch user details from the new users table
  const { data: user, error: userError } = await supabase
    .from("users")
    .select("*")
    .eq("ismis_id", parseInt(id, 10))
    .maybeSingle();

  if (userError || !user) {
    redirect("/admin/users");
  }

  // Get systems from the users table (stored as array)
  const userSystems = user.systems || [];

  // Fetch the user's roles from the user_roles junction table (multi-role).
  // user_roles.user_id references profiles(id) which equals users.auth_user_id.
  const { data: userRoleRows } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.auth_user_id);

  const userRoles =
    userRoleRows && userRoleRows.length > 0
      ? userRoleRows.map((r: any) => r.role)
      : user.role
        ? [user.role]
        : [];

  return (
    <EditUserPageView
      userId={id}
      initialData={{
        firstName: user.first_name,
        middleName: user.middle_name || "",
        lastName: user.last_name,
        ismisId: user.ismis_id.toString(),
        email: user.email || "",
        role: user.role,
        roles: userRoles,
        campus: assignedCampus,
        office: user.office || "",
        reiSubDepartment: user.rei_sub_department || "",
        systems: userSystems,
        designationId: user.designation_id?.toString() || "",
        departmentId: user.department_id?.toString() || "",
        postgraduateEducationId: user.postgraduate_education_id?.toString() || "",
      }}
      assignedCampus={assignedCampus}
      officeOptions={officeOptions}
      systemOptions={systemOptions}
      roleOptions={roleOptions}
      designationOptions={designationOptions}
      departmentOptions={departmentOptions}
      postgraduateEducationOptions={postgraduateEducationOptions}
    />
  );
}
