import { getSession } from "@/lib/auth";
import { listOfficesDirect } from "@/lib/supabase/queries";
import { AdminOfficeManagementView } from "./_components/admin-office-management-view";
import {
  createOffice,
  updateOffice,
  deleteOffice,
} from "@/lib/actions/admin-office-actions";

export default async function OfficeManagementPage() {
  const session = await getSession();
  
  if (!session || session.role !== "admin") {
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
    />
  );
}
