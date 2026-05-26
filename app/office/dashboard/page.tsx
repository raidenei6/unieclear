import { getSession } from "@/lib/auth";
import {
  DEFAULT_SCHOOL_YEAR,
  DEFAULT_SEMESTER,
  getOfficeLabel,
} from "@/lib/constants";
import { saveOfficeEvaluation } from "@/lib/actions/office-evaluation-actions";
import { fetchInternalApi } from "@/lib/server-fetch";
import type { ClearanceCycle, EvaluationStudent } from "@/types/eclearance";
import { OfficeDashboardView } from "./_components/office-dashboard-view";

export default async function OfficeDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await getSession();
  const params = await searchParams;
  const query = new URLSearchParams();
  query.set("schoolYear", params.schoolYear ?? DEFAULT_SCHOOL_YEAR);
  query.set("semester", params.semester ?? DEFAULT_SEMESTER);

  const { data } = await fetchInternalApi<{
    data: {
      clearance: ClearanceCycle | null;
      students: EvaluationStudent[];
      activeClearance: ClearanceCycle | null;
      periods: ClearanceCycle[];
      canEdit: boolean;
      isRosterPreview: boolean;
    };
  }>(`/api/office/evaluations?${query}`, { cache: "no-store" });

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
      onSaveEvaluation={saveOfficeEvaluation}
    />
  );
}
