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

  // Handle both separate params (schoolYear, semester) and combined param (year)
  let year: string | undefined;
  if (params.schoolYear && params.semester) {
    // Format: "2027-2028 - 1"
    year = `${params.schoolYear} - ${params.semester}`;
  } else if (params.year) {
    // Handle combined param (e.g., "2026-2027-1" or "2026-2027 - 1")
    const parts = params.year.split('-').map(p => p.trim());
    if (parts.length >= 3) {
      year = `${parts[0]}-${parts[1]} - ${parts[2]}`;
    }
  }

  // Load clearance data with optional filtering by year
  const data = await getStudentClearanceDirect(
    session!.uid,
    session!.campus,
    { year }
  ) as StudentClearanceData;

  return <StudentDashboardView data={data} schoolYear={params.schoolYear} semester={params.semester} />;
}
