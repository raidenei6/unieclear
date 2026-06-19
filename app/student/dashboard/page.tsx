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
  const data = await getStudentClearanceDirect(
    session!.uid,
    session!.campus,
    { clearanceId: params.clearanceId ? Number.parseInt(params.clearanceId, 10) : undefined }
  ) as StudentClearanceData;

  return <StudentDashboardView data={data} />;
}
