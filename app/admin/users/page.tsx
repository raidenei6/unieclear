import { createUser, deleteUser, deleteAllUsers } from "@/lib/actions/admin-user-actions";
import { requireSession, ROLES } from "@/lib/auth";
import { listAdminUsersDirect, listDepartmentsDirect, listOfficesDirect, listRanksDirect, listRolesDirect, listDesignationsDirect } from "@/lib/supabase/queries";
import type { AdminUser } from "@/types/eclearance";
import { AdminUsersPageView } from "./_components/admin-users-page-view";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await requireSession();
  if (session.role !== ROLES.ADMIN) {
    throw new Error("Forbidden");
  }
  const assignedCampus = session.campus;
  const params = await searchParams;

  const [users, offices, departments, ranks, roles, designations] = await Promise.all([
    listAdminUsersDirect(
      {
        q: params.q ?? undefined,
        role: params.role ?? undefined,
        campus: params.campus ?? undefined,
        status: params.status ?? undefined,
      },
      assignedCampus
    ),
    listOfficesDirect(assignedCampus),
    listDepartmentsDirect(assignedCampus),
    listRanksDirect(assignedCampus),
    listRolesDirect(),
    listDesignationsDirect(),
  ]);

  const officeOptions = offices
    .filter((o) => o.isActive)
    .map((o) => ({ value: o.officeKey, label: o.title }));

  const departmentOptions = departments
    .filter((d) => d.isActive)
    .map((d) => ({ value: d.id, label: d.title }));

  const rankOptions = ranks
    .filter((r) => r.isActive)
    .map((r) => ({ value: r.rankKey, label: r.title }));

  const roleOptions = roles
    .filter((r) => r.role_key !== "super_admin")
    .map((r) => ({ value: r.role_key, label: r.display_name }));

  const designationOptions = designations
    .filter((d) => d.is_active)
    .map((d) => ({ value: d.designation_id, label: d.display_name }));

  return (
    <AdminUsersPageView
      initialUsers={users}
      onCreateUser={createUser}
      onDeleteUser={deleteUser}
      onDeleteAllUsers={deleteAllUsers}
      assignedCampus={assignedCampus}
      officeOptions={officeOptions}
      departmentOptions={departmentOptions}
      rankOptions={rankOptions}
      roleOptions={roleOptions}
      designationOptions={designationOptions}
    />
  );
}
