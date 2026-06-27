import { requireSession, ROLES } from "@/lib/auth";
import {
  uploadStudentRosterFile,
  clearStudentRosterFile,
} from "@/lib/actions/admin-student-roster-actions";
import { listRosterStudentsDirect } from "@/lib/supabase/queries";
import type { StudentRosterEntry } from "@/types/eclearance";
import { AdminStudentsView } from "./_components/admin-students-view";

export default async function AdminStudentsPage() {
  const session = await requireSession();
  if (session.role !== ROLES.ADMIN) {
    throw new Error("Forbidden");
  }

  // Return the full campus roster. The roster panel filters client-side via URL
  // params and builds its dropdown options from this complete list, so filtering
  // here would collapse those options to only the currently-selected value.
  const { students, stats } = await listRosterStudentsDirect(session.campus);

  return (
    <AdminStudentsView
      initialStudents={students}
      assignedCampus={session.campus}
      rosterStats={stats}
      onUploadFile={uploadStudentRosterFile}
      onClearAll={clearStudentRosterFile}
    />
  );
}
