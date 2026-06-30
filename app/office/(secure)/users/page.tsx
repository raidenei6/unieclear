import { getSession, ROLES } from "@/lib/auth";
import { listOfficeSubUsersDirect } from "@/lib/supabase/queries";
import { createOfficeSubUser, deleteOfficeSubUser } from "@/lib/actions/office-user-actions";
import { listDesignationsDirect, listOrganizationsDirect, listPositionsDirect } from "@/lib/supabase/queries";
import { OfficeUsersPageView } from "./_components/office-users-page-view";

export default async function OfficeUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await getSession();
  if (session?.role !== ROLES.OFFICE) {
    throw new Error("Forbidden");
  }
  const assignedCampus = session.campus;
  const assignedOffice = session.office;
  const params = await searchParams;

  if (!assignedCampus || !assignedOffice) {
    throw new Error("Campus and office must be assigned");
  }

  const [users, designations, organizations, positions] = await Promise.all([
    listOfficeSubUsersDirect(
      {
        q: params.q ?? undefined,
        status: params.status ?? undefined,
      },
      assignedCampus,
      assignedOffice
    ),
    listDesignationsDirect(),
    assignedOffice === "student_organization" ? listOrganizationsDirect(assignedCampus) : Promise.resolve([]),
    assignedOffice?.toLowerCase()?.includes("student_government") || assignedOffice?.toLowerCase() === "ssg" ? listPositionsDirect(assignedCampus) : Promise.resolve([]),
  ]);

  const isStudentOrgOffice = assignedOffice === "student_organization";
  const isStudentGovernmentOffice = assignedOffice?.toLowerCase()?.includes("student_government") || assignedOffice?.toLowerCase() === "ssg";
  
  const designationOptions = designations
    .filter((d) => d.is_active)
    .map((d) => ({ 
      value: String(d.designation_id), 
      label: d.display_name,
      key: d.designation_key 
    }));

  const organizationOptions = organizations
    .filter((o) => o.isActive)
    .map((o) => ({
      value: String(o.id),
      label: o.title,
      code: o.organizationCode
    }));

  const positionOptions = positions
    .filter((p) => p.isActive)
    .map((p) => ({
      value: String(p.id),
      label: p.title,
      key: p.positionKey
    }));

  return (
    <OfficeUsersPageView
      initialUsers={users}
      assignedCampus={assignedCampus}
      assignedOffice={assignedOffice}
      onDeleteSubUser={deleteOfficeSubUser}
      onCreateSubUser={createOfficeSubUser}
      designationOptions={designationOptions}
      organizationOptions={organizationOptions}
      positionOptions={positionOptions}
      isStudentOrgOffice={isStudentOrgOffice}
      isStudentGovernmentOffice={isStudentGovernmentOffice}
    />
  );
}
