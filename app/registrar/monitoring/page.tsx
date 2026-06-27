import { getSession } from "@/lib/auth";
import { fetchInternalApi } from "@/lib/server-fetch";
import type { MonitoringStudent, RosterPeriod } from "@/types/eclearance";
import { MonitoringView } from "./_components/monitoring-view";
import { unstable_noStore } from "next/cache";

export default async function RegistrarMonitoringPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  unstable_noStore();
  const session = await getSession();
  const params = await searchParams;
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.schoolYear) query.set("schoolYear", params.schoolYear);
  if (params.semester) query.set("semester", params.semester);
  if (params.clearanceType) query.set("clearanceType", params.clearanceType);
  if (params.course) query.set("course", params.course);
  if (params.year) query.set("year", params.year);
  if (params.status) query.set("status", params.status);
  if (params.pendingOffice) query.set("pendingOffice", params.pendingOffice);

  const { data: students, campus, schoolYear, semester, clearanceType, availablePeriods } = await fetchInternalApi<{
    data: MonitoringStudent[];
    campus: string;
    schoolYear: string | null;
    semester: string | null;
    clearanceType: string | null;
    availablePeriods: RosterPeriod[];
  }>(`/api/registrar/monitoring?${query}`, { cache: "no-store" });

  return (
    <MonitoringView
      students={students}
      campus={campus ?? session?.campus ?? ""}
      schoolYear={schoolYear}
      semester={semester}
      clearanceType={clearanceType}
      availablePeriods={availablePeriods}
    />
  );
}
