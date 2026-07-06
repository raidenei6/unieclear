import { getSession } from "@/lib/auth";
import { fetchInternalApi } from "@/lib/server-fetch";
import type { MonitoringStudent, RosterPeriod } from "@/types/eclearance";
import { MonitoringView } from "./_components/monitoring-view";
import { unstable_noStore } from "next/cache";
import { Suspense } from "react";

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
      <MonitoringView
        students={students}
        campus={campus ?? session?.campus ?? ""}
        schoolYear={schoolYear}
        semester={semester}
        clearanceType={clearanceType}
        availablePeriods={availablePeriods}
      />
    </Suspense>
  );
}
