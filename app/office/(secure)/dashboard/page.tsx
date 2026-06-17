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
  unclearAllStudents,
} from "@/lib/actions/office-evaluation-actions";
import {
  createOfficeRequirement,
  updateOfficeRequirement,
  deleteOfficeRequirement,
} from "@/lib/actions/office-requirement-actions";
import {
  listOfficeEvaluationsDirect,
  listOfficeRequirementsDirect,
} from "@/lib/supabase/queries";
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

  const requirements = await listOfficeRequirementsDirect(
    session?.campus ?? "",
    session?.office ?? ""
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
      requirements={requirements}
      onSaveEvaluation={saveOfficeEvaluation}
      onClearAll={clearAllStudents}
      onUnclearAll={unclearAllStudents}
      onCreateRequirement={createOfficeRequirement}
      onUpdateRequirement={updateOfficeRequirement}
      onDeleteRequirement={deleteOfficeRequirement}
    />
  );
}
