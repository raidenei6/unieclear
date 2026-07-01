import { getSession } from "@/lib/auth";
import {
  createClearanceCycle,
  updateClearanceCycle,
  previewRosterStudents,
  getClearanceById,
  getClearanceTemplate,
  listSavedClearanceTemplates,
  getSavedTemplate,
  saveClearanceTemplate,
  deleteSavedTemplate,
  getUsersByOfficeAndDesignation,
  getCollegeDeanAssignments,
} from "@/lib/actions/registrar-clearance-actions";
import { listRosterPeriodsByCampusDirect, listOfficesWithHeadsDirect, listClearanceTypesDirect, listDesignationsDirect } from "@/lib/supabase/queries";
import { CreateClearanceView } from "./_components/create-clearance-view";

export default async function CreateClearancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await getSession();
  const campus = session?.campus ?? "";
  const params = await searchParams;
  const clearanceId = params.clearanceId ? Number.parseInt(params.clearanceId, 10) : undefined;

  const rosterPeriods = campus ? await listRosterPeriodsByCampusDirect(campus) : [];
  const officesWithHeads = campus ? await listOfficesWithHeadsDirect(campus) : [];
  const clearanceTypes = await listClearanceTypesDirect();
  const designations = await listDesignationsDirect();
  const collegeDeanAssignments = campus ? await getCollegeDeanAssignments() : [];

  // Fetch all saved templates to get the most recent one
  const savedTemplates = await listSavedClearanceTemplates();
  const mostRecentTemplate = savedTemplates.length > 0 ? savedTemplates[0] : null;

  // If clearanceId is provided, fetch the existing clearance data
  let existingClearance = null;
  if (clearanceId) {
    existingClearance = await getClearanceById(clearanceId);
    console.log("Page - existingClearance:", existingClearance);
  }

  return (
    <CreateClearanceView
      assignedCampus={campus}
      rosterPeriods={rosterPeriods}
      officesWithHeads={officesWithHeads}
      clearanceTypes={clearanceTypes}
      designations={designations}
      existingClearance={existingClearance}
      onCreateClearance={createClearanceCycle}
      onUpdateClearance={updateClearanceCycle}
      onPreviewRoster={previewRosterStudents}
      onLoadTemplate={getClearanceTemplate}
      onListSavedTemplates={listSavedClearanceTemplates}
      onGetSavedTemplate={getSavedTemplate}
      onSaveTemplate={saveClearanceTemplate}
      onDeleteTemplate={deleteSavedTemplate}
      onGetUsersByOfficeAndDesignation={getUsersByOfficeAndDesignation}
      collegeDeanAssignments={collegeDeanAssignments}
      mostRecentTemplate={mostRecentTemplate}
    />
  );
}
