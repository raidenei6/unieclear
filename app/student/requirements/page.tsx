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
  
  // Support both old format (year parameter) and new format (schoolYear + semester parameters)
  let selectedYear: string | undefined;
  if (params.schoolYear && params.semester) {
    selectedYear = `${params.schoolYear} - ${params.semester}`;
  } else if (params.year) {
    const parts = params.year.split('-');
    if (parts.length >= 3) {
      selectedYear = `${parts[0]}-${parts[1]} - ${parts[2]}`;
    } else {
      selectedYear = params.year.replace('-', ' - ');
    }
  }
  
  const data = await getStudentClearanceDirect(
    session!.uid,
    session!.campus,
    { year: selectedYear }
  ) as StudentClearanceData;

  return <StudentRequirementsView requirements={data.requirements} />;
}
