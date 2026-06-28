import { getSession } from "@/lib/auth";
import { requireSession } from "@/lib/auth";
import {
  listCountersignerEvaluationsDirect,
  listOfficeClearancesDirect,
} from "@/lib/supabase/queries";
import { updateCountersignStatus } from "@/lib/actions/admin-countersigner-actions";
import { CountersignerDashboardView } from "./_components/countersigner-dashboard-view";
import { unstable_noStore } from "next/cache";

export default async function CountersignerDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  unstable_noStore();
  const session = await requireSession();
  const params = await searchParams;

  // Get office clearances for the user's office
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
      schoolYear = `${parts[0]}-${parts[1]}`;
      semester = parts[2];
    }
  }

  // If no clearanceId is provided in params, use the first available office clearance
  const clearanceId = params.clearanceId
    ? Number.parseInt(params.clearanceId, 10)
    : (officeClearances.length > 0 ? officeClearances[0].clearanceId : undefined);

  const data = await listCountersignerEvaluationsDirect(
    session?.campus ?? "",
    session?.office ?? "",
    session?.uid ?? "",
    {
      schoolYear,
      semester,
      clearanceId: clearanceId,
    }
  );

  return (
    <CountersignerDashboardView
      students={data.students}
      clearance={data.clearance}
      activeClearance={data.activeClearance}
      periods={data.periods}
      campus={session?.campus ?? ""}
      officeName={session?.office ?? ""}
      officeClearances={officeClearances}
      onUpdateCountersignStatus={updateCountersignStatus}
    />
  );
}
