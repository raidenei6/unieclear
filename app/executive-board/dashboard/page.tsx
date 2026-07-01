import { getExecutiveBoardSession } from "@/lib/actions/executive-board-auth";
import { listAssignedStudentsForExecutiveBoard } from "@/lib/actions/executive-board-approval-actions";
import { redirect } from "next/navigation";
import { ExecutiveBoardDashboardView } from "./_components/executive-board-dashboard-view";

export default async function ExecutiveBoardDashboard() {
  const session = await getExecutiveBoardSession();
  
  if (!session) {
    redirect("/executive-board-login");
  }

  const campus = session.campus || "BISU Clarin";
  const assignedStudents = await listAssignedStudentsForExecutiveBoard(campus);
  const hasAssignedStudents = assignedStudents.length > 0;

  return (
    <ExecutiveBoardDashboardView 
      assignedStudents={assignedStudents}
      campus={campus}
      hasAssignedStudents={hasAssignedStudents}
    />
  );
}
