import { getSession } from "@/lib/auth";
import { fetchInternalApi } from "@/lib/server-fetch";
import type { MonitoringStudent } from "@/types/eclearance";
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

  const { data: students, campus } = await fetchInternalApi<{
    data: MonitoringStudent[];
    campus: string;
  }>(`/api/registrar/monitoring?${query}`, { cache: "no-store" });

  return (
    <MonitoringView
      students={students}
      campus={campus ?? session?.campus ?? ""}
    />
  );
}
