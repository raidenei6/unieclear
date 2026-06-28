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
import { listRosterPeriodsByCampusDirect, listOfficesWithHeadsDirect, listClearanceTypesDirect, listOfficeStaffDirect } from "@/lib/supabase/queries";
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
  const staff = campus ? await listOfficeStaffDirect({}, campus) : [];
  const staffWithRole = staff.map(s => ({
    ismisId: typeof s.ismisId === 'number' ? s.ismisId : (s.ismisId ? Number(s.ismisId) : 0),
    name: s.name || '',
    office: s.office || null,
    officeTitle: s.officeTitle || null,
    role: s.role || 'office'
  }));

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
      availableStaff={staffWithRole}
      onUpdateClearance={updateClearanceCycle}
      onLoadTemplate={getClearanceTemplate}
      onListSavedTemplates={listSavedClearanceTemplates}
      onGetSavedTemplate={getSavedTemplate}
      onSaveTemplate={saveClearanceTemplate}
      onDeleteTemplate={deleteSavedTemplate}
    />
  );
}
