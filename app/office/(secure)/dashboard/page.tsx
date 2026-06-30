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
  checkStudentClearableBySDS,
  assignSubUserToStudent,
} from "@/lib/actions/office-evaluation-actions";
import {
  listOfficeEvaluationsDirect,
  listClearanceTypesDirect,
  listOfficeClearanceTypesDirect,
  listOfficeClearancesDirect,
  listOfficeSubUsersDirect,
  listOrganizationsDirect,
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

  // Handle both separate params (schoolYear, semester) and combined param (year)
  let schoolYear = params.schoolYear;
  let semester = params.semester;
  if (params.year) {
    const parts = params.year.split('-');
    if (parts.length >= 3) {
      // Format: "2026-2027-1" -> schoolYear: "2026-2027", semester: "1"
      schoolYear = `${parts[0]}-${parts[1]}`;
      semester = parts[2];
    }
  }

  // If no clearanceId is provided in params, use the first available office clearance
  const clearanceId = params.clearanceId
    ? Number.parseInt(params.clearanceId, 10)
    : (officeClearances.length > 0 ? officeClearances[0].clearanceId : undefined);

  const data = await listOfficeEvaluationsDirect(
    session?.campus ?? "",
    session?.office ?? "",
    {
      schoolYear,
      semester,
      clearanceId: clearanceId,
    }
  );

  const clearanceTypes = await listClearanceTypesDirect();

  const officeClearanceTypes = await listOfficeClearanceTypesDirect(
    session?.campus ?? "",
    session?.office ?? ""
  );

  // Fetch sub-users for this office (for Student Organization and Student Government assignment)
  const subUsers = session?.office === "student_organization" || session?.office?.toLowerCase()?.includes("student_government") || session?.office === "ssg"
    ? await listOfficeSubUsersDirect(
        { q: "", status: "Active" },
        session?.campus ?? "",
        session?.office ?? ""
      )
    : [];

  // Fetch organizations for sub-user creation
  const organizations = await listOrganizationsDirect(session?.campus ?? "");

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
      clearanceTypes={clearanceTypes}
      officeClearanceTypes={officeClearanceTypes}
      officeClearances={officeClearances}
      onSaveEvaluation={saveOfficeEvaluation}
      onClearAll={clearAllStudents}
      onUnclearAll={unclearAllStudents}
      onCheckClearableBySDS={checkStudentClearableBySDS}
      onAssignSubUser={assignSubUserToStudent}
      subUsers={subUsers}
      organizations={organizations}
    />
  );
}
