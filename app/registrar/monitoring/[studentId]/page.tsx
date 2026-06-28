import { getSession } from "@/lib/auth";
import { fetchInternalApi } from "@/lib/server-fetch";
import type { MonitoringStudent } from "@/types/eclearance";
import { StudentClearanceDetails } from "./_components/student-clearance-details";
import { unstable_noStore } from "next/cache";

export default async function StudentClearancePage({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  unstable_noStore();
  const session = await getSession();
  const { studentId } = await params;
  const sp = await searchParams;
  
  const query = new URLSearchParams();
  if (sp.schoolYear) query.set("schoolYear", sp.schoolYear);
  if (sp.semester) query.set("semester", sp.semester);
  if (sp.clearanceType) query.set("clearanceType", sp.clearanceType);

  // Fetch all students for the period to find the specific student
  const response = await fetchInternalApi<{
    data: MonitoringStudent[];
  }>(`/api/registrar/monitoring?${query}`, { cache: "no-store" });

  const student = response?.data.find((s: MonitoringStudent) => s.studentId === studentId);

  if (!student) {
    return (
      <div className="p-8">
        <p className="text-muted-foreground">Student not found.</p>
      </div>
    );
  }

  return (
    <StudentClearanceDetails
      student={student}
      schoolYear={sp.schoolYear}
      semester={sp.semester}
      clearanceType={sp.clearanceType}
    />
  );
}
