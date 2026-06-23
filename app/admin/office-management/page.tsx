import { getSession, hasRole } from "@/lib/auth";
import { listOfficesDirect } from "@/lib/supabase/queries";
import { AdminOfficeManagementView } from "./_components/admin-office-management-view";
import {
  createOffice,
  updateOffice,
  deleteOffice,
  deleteAllOffices,
} from "@/lib/actions/admin-office-actions";

export default async function OfficeManagementPage() {
  const session = await getSession();
  
  if (!session || !hasRole(session, "admin")) {
    return null;
  }

  const offices = await listOfficesDirect(session!.campus);

  return (
    <AdminOfficeManagementView
      initialOffices={offices}
      assignedCampus={session!.campus}
      onCreate={createOffice}
      onUpdate={updateOffice}
      onDelete={deleteOffice}
      onDeleteAll={deleteAllOffices}
    />
  );
}
