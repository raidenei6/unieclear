import { getSession } from "@/lib/auth";
import { requireStudent } from "@/lib/middleware/auth";
import { signOut } from "@/lib/actions/auth-actions";
import { getStudentClearanceDirect } from "@/lib/supabase/queries";
import type { StudentClearanceData } from "@/types/eclearance";
import { StudentDashboardView } from "./_components/student-dashboard-view";

export default async function StudentDashboardPage() {
  await requireStudent();
  const session = await getSession();
  const data = await getStudentClearanceDirect(
    session!.userId,
    session!.campus
  ) as StudentClearanceData;

  return (
    <StudentDashboardView
      data={data}
      studentName={data.studentInfo.name || "Student"}
      campus={session?.campus ?? "BISU Main"}
      onSignOut={signOut}
    />
  );
}
