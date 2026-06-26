import { getSession } from "@/lib/auth";
import {
  updateClearanceCycle,
  previewRosterStudents,
  getClearanceById,
  getClearanceTemplate,
  listSavedClearanceTemplates,
  getSavedTemplate,
  saveClearanceTemplate,
  deleteSavedTemplate,
} from "@/lib/actions/registrar-clearance-actions";
import { listRosterPeriodsByCampusDirect, listOfficesWithHeadsDirect, listClearanceTypesDirect } from "@/lib/supabase/queries";
import { UpdateClearanceView } from "./_components/update-clearance-view";

export default async function UpdateClearancePage({
  params,
}: {
  params: Promise<{ clearanceId: string }>;
}) {
  const session = await getSession();
  const campus = session?.campus ?? "";
  const { clearanceId } = await params;
  const clearanceIdNum = Number.parseInt(clearanceId, 10);

  const rosterPeriods = campus ? await listRosterPeriodsByCampusDirect(campus) : [];
  const officesWithHeads = campus ? await listOfficesWithHeadsDirect(campus) : [];
  const clearanceTypes = await listClearanceTypesDirect();

  // Fetch the existing clearance data
  const existingClearance = await getClearanceById(clearanceIdNum);

  if (!existingClearance) {
    throw new Error("Clearance not found");
  }

  return (
    <UpdateClearanceView
      assignedCampus={campus}
      rosterPeriods={rosterPeriods}
      officesWithHeads={officesWithHeads}
      clearanceTypes={clearanceTypes}
      existingClearance={existingClearance}
      onUpdateClearance={updateClearanceCycle}
      onLoadTemplate={getClearanceTemplate}
      onListSavedTemplates={listSavedClearanceTemplates}
      onGetSavedTemplate={getSavedTemplate}
      onSaveTemplate={saveClearanceTemplate}
      onDeleteTemplate={deleteSavedTemplate}
    />
  );
}
