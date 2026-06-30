import { getSession, ROLES } from "@/lib/auth";
import { listDesignationsDirect, listOrganizationsDirect, listPositionsDirect } from "@/lib/supabase/queries";
import { createOfficeSubUser } from "@/lib/actions/office-user-actions";
import { CreateOfficeSubUserPageView } from "./_components/create-office-sub-user-page-view";

export default async function CreateOfficeSubUserPage() {
  const session = await getSession();

  if (!session || session.role !== ROLES.OFFICE) {
    throw new Error("Forbidden");
  }

  const assignedCampus = session.campus;
  const assignedOffice = session.office;

  if (!assignedCampus || !assignedOffice) {
    throw new Error("Campus and office must be assigned");
  }

  const [designations, organizations, positions] = await Promise.all([
    listDesignationsDirect(),
    assignedOffice?.includes("student_organization") ? listOrganizationsDirect(assignedCampus) : Promise.resolve([]),
    assignedOffice?.toLowerCase()?.includes("student_government") || assignedOffice?.toLowerCase() === "ssg" ? listPositionsDirect(assignedCampus) : Promise.resolve([]),
  ]);

  const isStudentOrgOffice = assignedOffice?.includes("student_organization") ?? false;
  const isStudentGovernmentOffice = (assignedOffice?.toLowerCase()?.includes("student_government") || assignedOffice?.toLowerCase() === "ssg") ?? false;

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
    <CreateOfficeSubUserPageView
      assignedCampus={assignedCampus}
      assignedOffice={assignedOffice}
      designationOptions={designationOptions}
      organizationOptions={organizationOptions}
      positionOptions={positionOptions}
      isStudentOrgOffice={isStudentOrgOffice}
      isStudentGovernmentOffice={isStudentGovernmentOffice}
      onCreateSubUser={createOfficeSubUser}
    />
  );
}
