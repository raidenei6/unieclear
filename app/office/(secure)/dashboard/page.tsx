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
  listPositionsDirect,
  listDepartmentsDirect,
  getCourseOrganizationMappingsDirect,
} from "@/lib/supabase/queries";
import type { ClearanceCycle, EvaluationStudent } from "@/types/eclearance";
import { OfficeDashboardView } from "./_components/office-dashboard-view";
import { unstable_noStore } from "next/cache";
import { Suspense } from "react";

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

  // If no clearanceId is provided in params, try to find a clearance matching schoolYear and semester
  // Only fall back to first available clearance if no parameters are provided at all
  let clearanceId = params.clearanceId
    ? Number.parseInt(params.clearanceId, 10)
    : undefined;

  if (!clearanceId && schoolYear && semester) {
    // Find clearance matching the provided school year and semester
    const matchingClearance = officeClearances.find(
      c => c.schoolYear === schoolYear && c.semester === semester
    );
    if (matchingClearance) {
      clearanceId = matchingClearance.clearanceId;
    }
    // If no matching clearance found, keep clearanceId as undefined to show empty state
  } else if (!clearanceId && !schoolYear && !semester && officeClearances.length > 0) {
    // Try to find active clearance first
    const activeClearance = officeClearances.find(
      c => c.schoolYear === DEFAULT_SCHOOL_YEAR && c.semester === DEFAULT_SEMESTER
    );
    if (activeClearance) {
      clearanceId = activeClearance.clearanceId;
    } else {
      // Only fall back to first available clearance if no active clearance found
      clearanceId = officeClearances[0].clearanceId;
    }
  }

  // Parallel fetch independent data
  const [
    data,
    clearanceTypes,
    officeClearanceTypes,
    subUsers,
    organizations,
    positions,
    departments,
  ] = await Promise.all([
    listOfficeEvaluationsDirect(
      session?.campus ?? "",
      session?.office ?? "",
      {
        schoolYear,
        semester,
        clearanceId: clearanceId,
      }
    ),
    listClearanceTypesDirect(),
    listOfficeClearanceTypesDirect(
      session?.campus ?? "",
      session?.office ?? ""
    ),
    listOfficeSubUsersDirect(
      { q: "", status: "Active" },
      session?.campus ?? "",
      session?.office ?? ""
    ),
    listOrganizationsDirect(session?.campus ?? ""),
    listPositionsDirect(session?.campus ?? ""),
    listDepartmentsDirect(session?.campus ?? ""),
  ]);

  // Fetch course-organization mappings for student organization office
  const { CAMPUS_ID_BY_NAME } = await import("@/lib/constants");
  const campusId = CAMPUS_ID_BY_NAME[session?.campus ?? ""];
  const courseOrganizationMappings = campusId 
    ? await getCourseOrganizationMappingsDirect(campusId)
    : [];

  return (
    <Suspense fallback={
      <div className="fixed inset-0 bg-white flex items-center justify-center z-[9999]">
        <div className="relative">
          <div className="absolute inset-0 w-24 h-24 border-4 border-[#4b1d8f] rounded-full animate-spin"></div>
          <img
            src="https://bisu.edu.ph/wp-content/themes/gwt-wordpress-gwt-wordpress-26.0.0/images/bisu-logo2.png"
            alt="BISU Logo"
            className="relative w-24 h-24 object-contain animate-spin"
            style={{ animationDirection: "reverse" }}
          />
        </div>
      </div>
    }>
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
        positions={positions}
        departments={departments}
        courseOrganizationMappings={courseOrganizationMappings}
      />
    </Suspense>
  );
}
