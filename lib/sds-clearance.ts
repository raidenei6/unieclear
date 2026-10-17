export type SdsClearability = { clearable: boolean; pendingOffices?: string[] };
type Office = { office_id: number; office_key: string; office_name: string };
type Status = { office_id: number; status: string };

/** Only inspect offices assigned to this student's clearance. */
export function getSdsClearability(clearanceType: string, offices: Office[], statuses: Status[]): SdsClearability {
  const officeById = new Map(offices.map(office => [office.office_id, office]));
  if (clearanceType === "non_graduating" || clearanceType === "graduating") {
    const deanStatuses = statuses.filter(status => officeById.get(status.office_id)?.office_key === "dean");
    if (!deanStatuses.length) return { clearable: false, pendingOffices: ["Dean (Not Configured)"] };
    return deanStatuses.every(status => status.status === "cleared")
      ? { clearable: true }
      : { clearable: false, pendingOffices: ["Dean"] };
  }
  if (clearanceType !== "internal") return { clearable: true };
  const pendingOffices = statuses.flatMap(status => {
    const office = officeById.get(status.office_id);
    return office && office.office_key !== "student_development_services" && status.status !== "cleared"
      ? [office.office_name] : [];
  });
  return pendingOffices.length ? { clearable: false, pendingOffices } : { clearable: true };
}
