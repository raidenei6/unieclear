import { getOfficeSubUserSession } from "@/lib/actions/office-sub-user-auth";
import { listAssignedStudents } from "@/lib/actions/office-sub-user-approval-actions";
import { listPositionsDirect, listDepartmentsDirect, listExecutiveBoardDirect } from "@/lib/supabase/queries";
import { SubUserDashboardView } from "./_components/sub-user-dashboard-view";

export default async function OfficeSubUserDashboard() {
  const session = await getOfficeSubUserSession();

  if (!session) {
    return (
      <div className="p-6">
        <p className="text-muted-foreground">Session expired. Please log in again.</p>
      </div>
    );
  }

  const assignedStudents = await listAssignedStudents(session.campus);
  const positions = await listPositionsDirect(session.campus);
  const departments = await listDepartmentsDirect(session.campus);
  const executiveBoardMembers = await listExecutiveBoardDirect(session.subUserId);

  return (
    <SubUserDashboardView
      assignedStudents={assignedStudents}
      campus={session.campus}
      positions={positions}
      departments={departments}
      session={session}
      executiveBoardMembers={executiveBoardMembers}
    />
  );
}
