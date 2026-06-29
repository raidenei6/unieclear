import { getOfficeSubUserSession } from "@/lib/actions/office-sub-user-auth";
import { listAssignedStudents } from "@/lib/actions/office-sub-user-approval-actions";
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

  return (
    <SubUserDashboardView
      assignedStudents={assignedStudents}
      campus={session.campus}
    />
  );
}
