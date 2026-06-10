import { getSession } from "@/lib/auth";
import { uploadStudentRosterFile } from "@/lib/actions/admin-student-roster-actions";
import { listRosterStudentsDirect } from "@/lib/supabase/queries";
import type { StudentRosterEntry } from "@/types/eclearance";
import { AdminStudentsView } from "./_components/admin-students-view";

export default async function AdminStudentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await getSession();
  const params = await searchParams;

  const { students, stats } = await listRosterStudentsDirect(session!.campus, {
    q: params.q ?? undefined,
    course: params.course ?? undefined,
    year: params.year ?? undefined,
    schoolYear: params.schoolYear ?? undefined,
    semester: params.semester ?? undefined,
  });

  return (
    <AdminStudentsView
      initialStudents={students}
      assignedCampus={session!.campus}
      rosterStats={stats}
      onUploadFile={uploadStudentRosterFile}
    />
  );
}
