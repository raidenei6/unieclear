import { getSession } from "@/lib/auth";
import { createClearanceCycle } from "@/lib/actions/registrar-clearance-actions";
import { fetchInternalApi } from "@/lib/server-fetch";
import type { ClearanceCycle } from "@/types/eclearance";
import { RegistrarDashboardView } from "./_components/registrar-dashboard-view";

export default async function RegistrarDashboardPage() {
  const session = await getSession();
  const { data: clearances } = await fetchInternalApi<{
    data: ClearanceCycle[];
  }>("/api/registrar/clearances", { cache: "no-store" });

  return (
    <RegistrarDashboardView
      initialClearances={clearances}
      assignedCampus={session?.campus ?? ""}
      onCreateClearance={createClearanceCycle}
    />
  );
}
