import { getSession, ROLES } from "@/lib/auth";
import { listOfficeSubUsersDirect } from "@/lib/supabase/queries";
import { createOfficeSubUser, deleteOfficeSubUser } from "@/lib/actions/office-user-actions";
import { listDesignationsDirect } from "@/lib/supabase/queries";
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

  const [users, designations] = await Promise.all([
    listOfficeSubUsersDirect(
      {
        q: params.q ?? undefined,
        status: params.status ?? undefined,
      },
      assignedCampus,
      assignedOffice
    ),
    listDesignationsDirect(),
  ]);

  const designationOptions = designations
    .filter((d) => d.is_active)
    .map((d) => ({ 
      value: String(d.designation_id), 
      label: d.display_name,
      key: d.designation_key 
    }));

  return (
    <OfficeUsersPageView
      initialUsers={users}
      assignedCampus={assignedCampus}
      assignedOffice={assignedOffice}
      onDeleteSubUser={deleteOfficeSubUser}
      onCreateSubUser={createOfficeSubUser}
      designationOptions={designationOptions}
    />
  );
}
