import { getSession } from "@/lib/auth";
import { requireStudent } from "@/lib/middleware/auth";
import { getStudentClearanceDirect } from "@/lib/supabase/queries";
import type { StudentClearanceData } from "@/types/eclearance";
import { StudentRequirementsView } from "./_components/student-requirements-view";

export default async function StudentRequirementsPage() {
  await requireStudent();
  const session = await getSession();
  const data = (await getStudentClearanceDirect(
    session!.uid,
    session!.campus
  )) as StudentClearanceData;

  return <StudentRequirementsView requirements={data.requirements} />;
}
