import { getSession, hasRole } from "@/lib/auth";
import { listDepartmentsDirect, listCollegesDirect } from "@/lib/supabase/queries";
import { AdminDepartmentManagementView } from "./_components/admin-department-management-view";
import {
  createDepartment,
  updateDepartment,
  deleteDepartment,
} from "@/lib/actions/admin-department-actions";

export default async function DepartmentManagementPage() {
  const session = await getSession();
  
  if (!session || !hasRole(session, "admin")) {
    return null;
  }

  const departments = await listDepartmentsDirect(session!.campus);
  const colleges = await listCollegesDirect(session!.campus);

  return (
    <AdminDepartmentManagementView
      initialDepartments={departments}
      initialColleges={colleges}
      assignedCampus={session!.campus}
      onCreate={createDepartment}
      onUpdate={updateDepartment}
      onDelete={deleteDepartment}
    />
  );
}
