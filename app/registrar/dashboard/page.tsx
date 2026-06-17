import { getSession } from "@/lib/auth";
import {
  createClearanceCycle,
  deleteClearanceCycle,
  listClearanceStudents,
  previewRosterStudents,
  setClearanceCycleStatus,
  updateClearanceCycle,
} from "@/lib/actions/registrar-clearance-actions";
import {
  listClearancesByCampusDirect,
  listRosterPeriodsByCampusDirect,
} from "@/lib/supabase/queries";
import { RegistrarDashboardView } from "./_components/registrar-dashboard-view";

export default async function RegistrarDashboardPage() {
  const session = await getSession();
  const campus = session?.campus ?? "";
  const [clearances, rosterPeriods] = campus
    ? await Promise.all([
        listClearancesByCampusDirect(campus),
        listRosterPeriodsByCampusDirect(campus),
      ])
    : [[], []];

  return (
    <RegistrarDashboardView
      initialClearances={clearances}
      rosterPeriods={rosterPeriods}
      assignedCampus={campus}
      userName={session?.name}
      onCreateClearance={createClearanceCycle}
      onUpdateClearance={updateClearanceCycle}
      onSetClearanceStatus={setClearanceCycleStatus}
      onDeleteClearance={deleteClearanceCycle}
      onListStudents={listClearanceStudents}
      onPreviewRoster={previewRosterStudents}
    />
  );
}
