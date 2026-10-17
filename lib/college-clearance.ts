type College = { id: number; college_key: string; title: string };

export function matchesCollege(value: string | null | undefined, college: College | undefined) {
  const normalized = value?.trim().toLowerCase();
  return Boolean(normalized && college &&
    [college.college_key, college.title].some(name => name.trim().toLowerCase() === normalized));
}

type Role = { officeKey: string; title: string; headName?: string; designationId?: number };
type Dean = { ismis_id: number; first_name: string; last_name: string; college_id: number | null };

/** Keep each dean's identity attached to their college, even when names coincide. */
export function expandCollegeDeanRoles<T extends Role>(roles: T[], deans: Dean[]) {
  return roles.flatMap<T & { collegeId: number | null; staffIsmisId: number | null }>(role => role.officeKey === "dean"
    ? deans.filter(dean => dean.college_id != null).map(dean => ({
        ...role,
        headName: `${dean.last_name}, ${dean.first_name}`,
        collegeId: dean.college_id,
        staffIsmisId: dean.ismis_id,
      }))
    : [{ ...role, collegeId: null, staffIsmisId: null }]);
}
