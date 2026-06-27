import { getSession } from "@/lib/auth";
import {
  listClearanceStudents,
} from "@/lib/actions/registrar-clearance-actions";
import { listClearancesByCampusDirect } from "@/lib/supabase/queries";
import { RegistrarDashboardView } from "./_components/registrar-dashboard-view";
import { unstable_noStore } from "next/cache";

export default async function RegistrarDashboardPage() {
  unstable_noStore();
  const session = await getSession();
  const campus = session?.campus ?? "";
  const clearances = campus ? await listClearancesByCampusDirect(campus) : [];

  return (
    <RegistrarDashboardView
      initialClearances={clearances}
      assignedCampus={campus}
      userName={session?.name}
      onListStudents={listClearanceStudents}
    />
  );
}
