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
  listClearanceTypesDirect,
  listOfficeClearanceTypesDirect,
  listOfficeClearancesDirect,
} from "@/lib/supabase/queries";
import type { ClearanceCycle, EvaluationStudent } from "@/types/eclearance";
import { OfficeDashboardView } from "./_components/office-dashboard-view";
import { unstable_noStore } from "next/cache";

export default async function OfficeDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  unstable_noStore();
  await requireOffice();
  const session = await getSession();
  const params = await searchParams;

  // Get office clearances first to determine which clearance to load
  const officeClearances = await listOfficeClearancesDirect(
    session?.campus ?? "",
    session?.office ?? ""
  );

  // If no clearanceId is provided in params, use the first available office clearance
  const clearanceId = params.clearanceId
    ? Number.parseInt(params.clearanceId, 10)
    : (officeClearances.length > 0 ? officeClearances[0].clearanceId : undefined);

  const data = await listOfficeEvaluationsDirect(
    session?.campus ?? "",
    session?.office ?? "",
    {
      schoolYear: params.schoolYear,
      semester: params.semester,
      clearanceId: clearanceId,
    }
  );

  const requirements = await listOfficeRequirementsDirect(
    session?.campus ?? "",
    session?.office ?? ""
  );

  const clearanceTypes = await listClearanceTypesDirect();

  const officeClearanceTypes = await listOfficeClearanceTypesDirect(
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
      clearanceTypes={clearanceTypes}
      officeClearanceTypes={officeClearanceTypes}
      officeClearances={officeClearances}
      onSaveEvaluation={saveOfficeEvaluation}
      onClearAll={clearAllStudents}
      onUnclearAll={unclearAllStudents}
      onCreateRequirement={createOfficeRequirement}
      onUpdateRequirement={updateOfficeRequirement}
      onDeleteRequirement={deleteOfficeRequirement}
    />
  );
}
