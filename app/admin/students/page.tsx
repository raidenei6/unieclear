import { getSession } from "@/lib/auth";
import { uploadStudentRosterFile } from "@/lib/actions/admin-student-roster-actions";
import { fetchInternalApi } from "@/lib/server-fetch";
import type { StudentRosterEntry } from "@/types/eclearance";
import { AdminStudentsView } from "./_components/admin-students-view";

export default async function AdminStudentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await getSession();
  const params = await searchParams;
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.course) query.set("course", params.course);
  if (params.year) query.set("year", params.year);

  const { data } = await fetchInternalApi<{
    data: {
      students: StudentRosterEntry[];
      stats: { total: number; withAccount: number };
    };
  }>(`/api/admin/students/roster?${query}`, { cache: "no-store" });

  return (
    <AdminStudentsView
      initialStudents={data.students}
      assignedCampus={session!.campus}
      rosterStats={data.stats}
      onUploadFile={uploadStudentRosterFile}
    />
  );
}
