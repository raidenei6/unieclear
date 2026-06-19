import { getSession } from "@/lib/auth";
import {
  createClearanceCycle,
  previewRosterStudents,
} from "@/lib/actions/registrar-clearance-actions";
import { getClearanceTemplate } from "@/lib/actions/registrar-clearance-actions";
import { listRosterPeriodsByCampusDirect, listOfficesWithHeadsDirect, listClearanceTypesDirect } from "@/lib/supabase/queries";
import { CreateClearanceView } from "./_components/create-clearance-view";

export default async function CreateClearancePage() {
  const session = await getSession();
  const campus = session?.campus ?? "";

  const rosterPeriods = campus ? await listRosterPeriodsByCampusDirect(campus) : [];
  const officesWithHeads = campus ? await listOfficesWithHeadsDirect(campus) : [];
  const clearanceTypes = await listClearanceTypesDirect();

  return (
    <CreateClearanceView
      assignedCampus={campus}
      rosterPeriods={rosterPeriods}
      officesWithHeads={officesWithHeads}
      clearanceTypes={clearanceTypes}
      onCreateClearance={createClearanceCycle}
      onPreviewRoster={previewRosterStudents}
      onLoadTemplate={getClearanceTemplate}
    />
  );
}
