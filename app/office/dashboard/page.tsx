import { getSession } from "@/lib/auth";
import { requireOffice } from "@/lib/middleware/auth";
import {
  DEFAULT_SCHOOL_YEAR,
  DEFAULT_SEMESTER,
  getOfficeLabel,
} from "@/lib/constants";
import {
  saveOfficeEvaluation,
  clearAllStudents,
} from "@/lib/actions/office-evaluation-actions";
import { signOut } from "@/lib/actions/auth-actions";
import { listOfficeEvaluationsDirect } from "@/lib/supabase/queries";
import type { ClearanceCycle, EvaluationStudent } from "@/types/eclearance";
import { OfficeDashboardView } from "./_components/office-dashboard-view";

export default async function OfficeDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireOffice();
  const session = await getSession();
  const params = await searchParams;

  const data = await listOfficeEvaluationsDirect(
    session?.campus ?? "",
    session?.office ?? "",
    {
      schoolYear: params.schoolYear ?? DEFAULT_SCHOOL_YEAR,
      semester: params.semester ?? DEFAULT_SEMESTER,
    }
  );

  return (
    <OfficeDashboardView
      students={data.students}
      clearance={data.clearance}
      activeClearance={data.activeClearance}
      periods={data.periods}
      canEdit={data.canEdit}
      isRosterPreview={data.isRosterPreview}
      campus={session?.campus ?? ""}
      officeName={getOfficeLabel(session?.office)}
      officeKey={session?.office ?? ""}
      userName={session?.name}
      onSaveEvaluation={saveOfficeEvaluation}
      onClearAll={clearAllStudents}
      onSignOut={signOut}
    />
  );
}
