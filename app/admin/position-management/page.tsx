import { getSession, hasRole } from "@/lib/auth";
import { listPositionsDirect } from "@/lib/supabase/queries";
import { AdminPositionManagementView } from "./_components/admin-position-management-view";
import {
  createPosition,
  updatePosition,
  deletePosition,
} from "@/lib/actions/admin-position-actions";

export default async function PositionManagementPage() {
  const session = await getSession();
  
  if (!session || !hasRole(session, "admin")) {
    return null;
  }

  const positions = await listPositionsDirect(session!.campus);

  return (
    <AdminPositionManagementView
      initialPositions={positions}
      assignedCampus={session!.campus}
      onCreate={createPosition}
      onUpdate={updatePosition}
      onDelete={deletePosition}
    />
  );
}
