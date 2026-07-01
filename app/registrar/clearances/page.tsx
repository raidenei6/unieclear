import { getSession } from "@/lib/auth";
import {
  deleteClearanceCycle,
  listClearanceStudents,
  setClearanceCycleStatus,
  deactivateAllClearances,
} from "@/lib/actions/registrar-clearance-actions";
import { listClearancesByCampusDirect } from "@/lib/supabase/queries";
import { ClearanceManagementView } from "./_components/clearance-management-view";

export default async function ClearanceManagementPage() {
  const session = await getSession();
  const campus = session?.campus ?? "";
  const clearances = campus ? await listClearancesByCampusDirect(campus) : [];

  return (
    <ClearanceManagementView
      initialClearances={clearances}
      assignedCampus={campus}
      userName={session?.name}
      onSetClearanceStatus={setClearanceCycleStatus}
      onDeleteClearance={deleteClearanceCycle}
      onListStudents={listClearanceStudents}
      onDeactivateAllClearances={deactivateAllClearances}
    />
  );
}
