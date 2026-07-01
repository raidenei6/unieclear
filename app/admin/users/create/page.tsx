import { redirect } from "next/navigation";
import { getSession, hasRole } from "@/lib/auth";
import { listDepartmentsDirect, listOfficesDirect, listRanksDirect, listSystemsDirect, listPostgraduateEducationTitlesDirect, listRolesDirect, listDesignationsDirect, listCollegesDirect } from "@/lib/supabase/queries";
import { CreateUserPageView } from "./_components/create-user-page-view";

export default async function CreateUserPage() {
  const session = await getSession();

  if (!session || !hasRole(session, "admin")) {
    redirect("/admin/dashboard");
  }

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
    .map((r) => ({
      value: r.role_key,
      label: r.display_name,
    }));

  const postgraduateEducationTitles = await listPostgraduateEducationTitlesDirect();
  const postgraduateEducationOptions = postgraduateEducationTitles.map((pet) => ({
    value: String(pet.id),
    label: pet.title,
  }));

  const departments = await listDepartmentsDirect(assignedCampus);
  const departmentOptions = departments
    .filter((d) => d.isActive)
    .map((d) => ({ value: d.id, label: d.title }));

  const ranks = await listRanksDirect(assignedCampus);
  const rankOptions = ranks
    .filter((r) => r.isActive)
    .map((r) => ({ value: r.rankKey, label: r.title }));

  const designations = await listDesignationsDirect();
  const designationOptions = designations
    .filter((d) => d.is_active)
    .map((d) => ({
      value: String(d.designation_id),
      label: d.display_name,
      key: d.designation_key
    }));

  const colleges = await listCollegesDirect(assignedCampus);
  const collegeOptions = colleges
    .filter((c) => c.isActive)
    .map((c) => ({ value: String(c.id), label: c.title }));

  return (
    <CreateUserPageView
      assignedCampus={assignedCampus}
      officeOptions={officeOptions}
      systemOptions={systemOptions}
      roleOptions={roleOptions}
      postgraduateEducationOptions={postgraduateEducationOptions}
      departmentOptions={departmentOptions}
      rankOptions={rankOptions}
      designationOptions={designationOptions}
      collegeOptions={collegeOptions}
    />
  );
}
