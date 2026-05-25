import { fetchInternalApi } from "@/lib/server-fetch";
import type { StudentClearanceData } from "@/types/eclearance";
import { StudentDashboardView } from "./_components/student-dashboard-view";

export default async function StudentDashboardPage() {
  const { data } = await fetchInternalApi<{ data: StudentClearanceData }>(
    "/api/student/clearance",
    { cache: "no-store" }
  );

  return <StudentDashboardView data={data} />;
}
