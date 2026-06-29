import { getSession, hasRole } from "@/lib/auth";
import { listOrganizationsDirect } from "@/lib/supabase/queries";
import { AdminOrganizationView } from "./_components/admin-organization-view";
import {
  createOrganization,
  updateOrganization,
  deleteOrganization,
  deleteAllOrganizations,
} from "@/lib/actions/admin-organization-actions";

export default async function OrganizationPage() {
  const session = await getSession();
  
  if (!session || !hasRole(session, "admin")) {
    return null;
  }

  const organizations = await listOrganizationsDirect(session!.campus);

  return (
    <AdminOrganizationView
      initialOrganizations={organizations}
      assignedCampus={session!.campus}
      onCreate={createOrganization}
      onUpdate={updateOrganization}
      onDelete={deleteOrganization}
      onDeleteAll={deleteAllOrganizations}
    />
  );
}
