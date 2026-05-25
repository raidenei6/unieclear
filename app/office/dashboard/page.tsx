import { getSession } from "@/lib/auth";
import { getOfficeLabel } from "@/lib/constants";
import { fetchInternalApi } from "@/lib/server-fetch";
import type { EvaluationStudent } from "@/types/eclearance";
import { OfficeDashboardView } from "./_components/office-dashboard-view";

export default async function OfficeDashboardPage() {
  const session = await getSession();
  const { data: students } = await fetchInternalApi<{
    data: EvaluationStudent[];
  }>("/api/office/evaluations", { cache: "no-store" });

  return (
    <OfficeDashboardView
      students={students}
      campus={session?.campus ?? ""}
      officeName={getOfficeLabel(session?.office)}
    />
  );
}
