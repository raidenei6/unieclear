import { getSession, ROLES } from "@/lib/auth";
import { listDesignationsDirect } from "@/lib/supabase/queries";
import { createOfficeSubUser } from "@/lib/actions/office-user-actions";
import { CreateOfficeSubUserPageView } from "./_components/create-office-sub-user-page-view";

export default async function CreateOfficeSubUserPage() {
  const session = await getSession();

  if (!session || session.role !== ROLES.OFFICE) {
    throw new Error("Forbidden");
  }

  const assignedCampus = session.campus;
  const assignedOffice = session.office;

  const designations = await listDesignationsDirect();
  const designationOptions = designations
    .filter((d) => d.is_active)
    .map((d) => ({ 
      value: String(d.designation_id), 
      label: d.display_name,
      key: d.designation_key 
    }));

  return (
    <CreateOfficeSubUserPageView
      assignedCampus={assignedCampus}
      assignedOffice={assignedOffice}
      designationOptions={designationOptions}
      onCreateSubUser={createOfficeSubUser}
    />
  );
}
