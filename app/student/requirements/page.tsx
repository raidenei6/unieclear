import { getSession } from "@/lib/auth";
import { requireStudent } from "@/lib/middleware/auth";
import { getStudentClearanceDirect } from "@/lib/supabase/queries";
import type { StudentClearanceData } from "@/types/eclearance";
import { StudentRequirementsView } from "./_components/student-requirements-view";
import { unstable_noStore } from "next/cache";

export default async function StudentRequirementsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  unstable_noStore();
  await requireStudent();
  const session = await getSession();
  const params = await searchParams;
  
  // If year parameter is provided, filter clearances by that academic year
  const selectedYear = params.year ? params.year.replace('-', ' - ') : undefined;
  
  const data = await getStudentClearanceDirect(
    session!.uid,
    session!.campus,
    { year: selectedYear }
  ) as StudentClearanceData;

  return <StudentRequirementsView requirements={data.requirements} />;
}
