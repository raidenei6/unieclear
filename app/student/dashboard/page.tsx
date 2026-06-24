import { getSession } from "@/lib/auth";
import { requireStudent } from "@/lib/middleware/auth";
import { getStudentClearanceDirect } from "@/lib/supabase/queries";
import type { StudentClearanceData } from "@/types/eclearance";
import { StudentDashboardView } from "./_components/student-dashboard-view";
import { unstable_noStore } from "next/cache";

export default async function StudentDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  unstable_noStore();
  await requireStudent();
  const session = await getSession();
  const params = await searchParams;
  
  // If year parameter is provided, filter clearances by that academic year
  // Otherwise, get all clearances and use the most recent one
  // Parse URL format (e.g., "2028-2029-1") to display format (e.g., "2028-2029 - 1")
  let selectedYear: string | undefined;
  if (params.year) {
    const parts = params.year.split('-');
    if (parts.length >= 3) {
      // Format: "2028-2029-1" -> "2028-2029 - 1"
      selectedYear = `${parts[0]}-${parts[1]} - ${parts[2]}`;
    }
  }
  
  // Only use clearanceId if the student is actually enrolled in that clearance
  // Otherwise, let the query find the appropriate clearance for the selected year
  let clearanceId: number | undefined;
  if (params.clearanceId) {
    clearanceId = Number.parseInt(params.clearanceId, 10);
  }
  
  const data = await getStudentClearanceDirect(
    session!.uid,
    session!.campus,
    { 
      clearanceId,
      year: selectedYear
    }
  ) as StudentClearanceData;

  return <StudentDashboardView data={data} />;
}
