import { redirect } from "next/navigation";
import { getSession, hasRole } from "@/lib/auth";
import { listSystemsDirect } from "@/lib/supabase/queries";
import { AdminSystemManagementView } from "./_components/admin-system-management-view";
import { createSystem, updateSystem, deleteSystem } from "@/lib/actions/admin-system-actions";

export default async function SystemManagementPage() {
  const session = await getSession();

  if (!session || !hasRole(session, "admin")) {
    redirect("/");
  }

  const systems = await listSystemsDirect(session.campus);

  return (
    <div className="p-8">
      <AdminSystemManagementView
        initialSystems={systems}
        assignedCampus={session.campus}
        onCreate={createSystem}
        onUpdate={updateSystem}
        onDelete={deleteSystem}
      />
    </div>
  );
}
