import { fetchInternalApi } from "@/lib/server-fetch";
import type { ClearanceCycle } from "@/types/eclearance";
import { RegistrarDashboardView } from "./_components/registrar-dashboard-view";

export default async function RegistrarDashboardPage() {
  const { data: clearances } = await fetchInternalApi<{
    data: ClearanceCycle[];
  }>("/api/registrar/clearances", { cache: "no-store" });

  return <RegistrarDashboardView initialClearances={clearances} />;
}
