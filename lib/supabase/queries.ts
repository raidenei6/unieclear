import { createAdminClient } from "@/lib/supabase/admin";
import { CAMPUS_ID_BY_NAME, CAMPUS_NAME_BY_ID, ROLES, ROLE_LABELS, getOfficeLabel, type Role } from "@/lib/constants";
import type { AdminDashboardStats, AdminUser, StudentRosterEntry, CampusAdmin, MonitoringStudent, ClearanceType } from "@/types/eclearance";

export type OfficeRow = {
  id: number;
  officeKey: string;
  title: string;
  isActive: boolean;
  sortOrder: number;
};

export type DepartmentRow = {
  id: number;
  departmentKey: string;
  title: string;
  isActive: boolean;
  sortOrder: number;
};

export type SystemRow = {
  id: number;
  systemKey: string;
  title: string;
  isActive: boolean;
  sortOrder: number;
  campusId: number;
};

export type ClearanceTemplateRow = {
  id: number;
  campusId: number;
  clearanceType: string;
  officeKey: string;
  titleOverride: string | null;
  sortOrder: number;
};

export async function getAdminDashboardStatsDirect(
  campusName: string
): Promise<AdminDashboardStats> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  // Get students with auth_user_id
  const { data: students, error: studentsError } = await supabase
    .from("students")
    .select("school_id")
    .eq("campus_id", campusId)
    .eq("status", "active")
    .not("auth_user_id", "is", null);

  if (studentsError) {
    throw new Error(`Failed to fetch students: ${studentsError.message}`);
  }

  // Get staff users (show all, not just those with auth_user_id)
  const { data: staffUsers, error: staffError } = await supabase
    .from("users")
    .select("ismis_id, role")
    .eq("campus_id", campusId)
    .eq("is_active", true);

  if (staffError) {
    throw new Error(`Failed to fetch staff: ${staffError.message}`);
  }

  const studentsCount = students?.length ?? 0;
  const officesCount = staffUsers?.filter((s) => s.role === "office").length ?? 0;
  const registrarsCount = staffUsers?.filter((s) => s.role === "registrar").length ?? 0;

  return [
    { label: "Total Users", value: String(studentsCount + officesCount + registrarsCount), color: "bg-primary" },
    { label: "Students", value: String(studentsCount), color: "bg-secondary" },
    { label: "Office Staff", value: String(officesCount), color: "bg-success" },
    { label: "Registrars", value: String(registrarsCount), color: "bg-pending" },
  ];
}

export async function listAdminUsersDirect(
  filters: {
    q?: string;
    role?: string;
    campus?: string;
    status?: string;
  },
  campusScope?: string
): Promise<AdminUser[]> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = campusScope ? CAMPUS_ID_BY_NAME[campusScope] : undefined;

  // Fetch users from the users table
  let usersQuery = supabase
    .from("users")
    .select("user_id, username, email, first_name, middle_name, last_name, role, is_active, ismis_id, designation_id, office, rei_sub_department, department_id, postgraduate_education_id, campus_id, systems, created_at");

  if (campusId) {
    usersQuery = usersQuery.eq("campus_id", campusId);
  }

  const { data: usersData } = await usersQuery;

  // Fetch campus names for mapping
  const { data: campuses } = await supabase.from("campuses").select("id, name");
  const campusMap = new Map((campuses ?? []).map((c) => [c.id, c.name]));

  // Fetch office titles for mapping
  const { data: offices } = await supabase.from("offices").select("office_key, title");
  const officeTitleMap = new Map((offices ?? []).map((o) => [o.office_key, o.title]));

  // Fetch designation names for mapping
  const { data: designations } = await supabase.from("designations").select("designation_id, display_name");
  const designationMap = new Map((designations ?? []).map((d) => [d.designation_id, d.display_name]));

  // Fetch department names for mapping
  const { data: departments } = await supabase.from("departments").select("id, title");
  const departmentMap = new Map((departments ?? []).map((d) => [d.id, d.title]));

  // Fetch postgraduate education titles for mapping
  const { data: postgraduateTitles } = await supabase.from("postgraduate_education_titles").select("id, title");
  const postgraduateTitleMap = new Map((postgraduateTitles ?? []).map((t) => [t.id, t.title]));

  // Import REI_SUB_DEPARTMENTS for mapping
  const { REI_SUB_DEPARTMENTS } = await import("@/lib/constants");
  const reiSubDepartmentMap = new Map(REI_SUB_DEPARTMENTS.map((d) => [d.value, d.label]));

  const users: AdminUser[] = [];

  // Convert users to AdminUser
  if (usersData) {
    usersData.forEach((user) => {
      const officeTitle = user.office ? officeTitleMap.get(user.office) : undefined;
      const designationName = user.designation_id ? designationMap.get(user.designation_id) : undefined;
      const departmentName = user.department_id ? departmentMap.get(user.department_id) : undefined;
      const postgraduateTitle = user.postgraduate_education_id
        ? postgraduateTitleMap.get(user.postgraduate_education_id)
        : undefined;
      const reiSubDepartment = user.rei_sub_department ? reiSubDepartmentMap.get(user.rei_sub_department) : undefined;
      
      const fullName = user.middle_name 
        ? `${user.first_name} ${user.middle_name} ${user.last_name}`
        : `${user.first_name} ${user.last_name}`;

      users.push({
        id: user.ismis_id || 0,
        name: fullName,
        role: user.role,
        roles: [user.role],
        campus: campusMap.get(user.campus_id) ?? "Unknown",
        status: user.is_active ? "Active" : "Inactive",
        ismisId: String(user.ismis_id),
        office: user.office,
        officeTitle: officeTitle ?? undefined,
        reiSubDepartment: reiSubDepartment ?? undefined,
        designation: designationName ?? undefined,
        department: departmentName ?? undefined,
        postgraduateTitle: postgraduateTitle ?? undefined,
        systemAccess: user.systems || [],
      });
    });
  }

  // Apply filters
  let result = users;

  const q = filters.q?.trim().toLowerCase();
  if (q) {
    result = result.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        (u.studentId && u.studentId.toLowerCase().includes(q)) ||
        (u.ismisId && u.ismisId.toLowerCase().includes(q)) ||
        u.role.toLowerCase().includes(q)
    );
  }

  if (filters.role && filters.role !== "all") {
    const roleLower = filters.role.toLowerCase();
    result = result.filter((u) => {
      const userRole = u.role.toLowerCase();
      // For office staff, check if it contains "office"
      if (roleLower === "office") {
        return userRole.includes("office");
      }
      // For other roles, check exact match or includes
      return userRole.includes(roleLower);
    });
  }

  if (filters.campus && filters.campus !== "all") {
    result = result.filter((u) => u.campus === filters.campus);
  }

  if (filters.status && filters.status !== "all") {
    result = result.filter((u) => u.status.toLowerCase() === filters.status!.toLowerCase());
  }

  return result;
}

export async function listStudentsDirect(
  filters: {
    q?: string;
    campus?: string;
    status?: string;
    course?: string;
    year?: string;
  },
  campusScope?: string
): Promise<AdminUser[]> {
  const users = await listAdminUsersDirect(filters, campusScope);
  return users.filter((u) => u.role.toLowerCase() === "student");
}

export async function listOfficeStaffDirect(
  filters: {
    q?: string;
    campus?: string;
    status?: string;
    office?: string;
  },
  campusScope?: string
): Promise<AdminUser[]> {
  const users = await listAdminUsersDirect(filters, campusScope);
  // Show office staff AND registrars on the Offices page. Both are campus staff
  // managed here; only students/campus-admins are excluded.
  return users.filter((u) => {
    const role = u.role.toLowerCase();
    return role.includes("office") || role.includes("registrar");
  });
}

export async function listClearanceTypesDirect() {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const { data: clearanceTypes, error } = await supabase
    .from("clearance_types")
    .select("*")
    .eq("is_active", true)
    .order("type_name", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch clearance types: ${error.message}`);
  }

  return clearanceTypes ?? [];
}

export async function listPostgraduateEducationTitlesDirect() {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const { data: postgraduateEducationTitles, error } = await supabase
    .from("postgraduate_education_titles")
    .select("*")
    .order("title", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch postgraduate education titles: ${error.message}`);
  }

  return postgraduateEducationTitles ?? [];
}

/**
 * Check if a user has access to a specific system
 * @param userId - The user's ISMIS ID (for staff) or school ID (for students)
 * @param userType - Either "staff" or "student"
 * @param systemKey - The system key to check access for (e.g., "uecs")
 * @param campusId - The campus ID to check system access within
 */
export async function checkUserSystemAccess(
  userId: number,
  userType: "staff" | "student",
  systemKey: string,
  campusId: number
): Promise<boolean> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  // For staff users, check the users table's systems column
  if (userType === "staff") {
    const { data: user, error: userError } = await supabase
      .from("users")
      .select("systems")
      .eq("ismis_id", userId)
      .eq("campus_id", campusId)
      .maybeSingle();

    if (userError || !user) {
      return false;
    }

    // Check if the systemKey is in the user's systems array
    const systems = user.systems || [];
    return systems.includes(systemKey);
  }

  // For students, check the legacy system_access table (students still use the old structure)
  const { data: system, error: systemError } = await supabase
    .from("systems")
    .select("id")
    .eq("system_key", systemKey)
    .eq("campus_id", campusId)
    .maybeSingle();

  if (systemError || !system) {
    return false;
  }

  const { data: systemAccess, error: accessError } = await supabase
    .from("system_access")
    .select("*")
    .eq("user_type", userType)
    .eq("user_id", userId)
    .eq("system_id", system.id)
    .maybeSingle();

  if (accessError) {
    return false;
  }

  return !!systemAccess;
}

export async function listOfficeClearanceTypesDirect(
  campusName: string,
  officeKey: string
) {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  // Get all clearance offices for this office
  const { data: clearanceOffices, error: coError } = await supabase
    .from("clearance_offices")
    .select("clearance_id")
    .eq("office_key", officeKey);

  if (coError) {
    throw new Error(`Failed to fetch clearance offices: ${coError.message}`);
  }

  if (!clearanceOffices || clearanceOffices.length === 0) {
    return [];
  }

  // Get the clearances for these clearance offices
  const clearanceIds = clearanceOffices.map((co: any) => co.clearance_id);
  const { data: clearances, error: clearancesError } = await supabase
    .from("clearances")
    .select("clearance_id, clearance_type")
    .in("clearance_id", clearanceIds)
    .eq("status", "open");

  if (clearancesError) {
    throw new Error(`Failed to fetch clearances: ${clearancesError.message}`);
  }

  // Get unique clearance types
  const clearanceTypes = Array.from(
    new Set((clearances ?? []).map((c: any) => c.clearance_type))
  );

  return clearanceTypes;
}

export async function listOfficeClearancesDirect(
  campusName: string,
  officeKey: string
) {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  // Get all clearance offices for this office that have a staff member assigned
  // Only show clearances where this office has both a role AND an assigned head
  const { data: clearanceOffices, error: coError } = await supabase
    .from("clearance_offices")
    .select("clearance_id, office_key")
    .eq("office_key", officeKey)
    .not("staff_ismis_id", "is", null);

  if (coError) {
    throw new Error(`Failed to fetch clearance offices: ${coError.message}`);
  }

  if (!clearanceOffices || clearanceOffices.length === 0) {
    return [];
  }

  // Get the clearances for these clearance offices - all clearances (not just open)
  const clearanceIds = clearanceOffices.map((co: any) => co.clearance_id);
  const { data: clearances, error: clearancesError } = await supabase
    .from("clearances")
    .select("*")
    .in("clearance_id", clearanceIds)
    .order("created_at", { ascending: false });

  if (clearancesError) {
    throw new Error(`Failed to fetch clearances: ${clearancesError.message}`);
  }

  return (clearances ?? []).map((c: any) => ({
    clearanceId: c.clearance_id,
    schoolYear: c.school_year,
    semester: c.semester,
    clearanceType: c.clearance_type,
  }));
}

export async function listRolesDirect() {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const { data: roles, error } = await supabase
    .from("roles")
    .select("role_id, role_key, display_name, description, is_active")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch roles: ${error.message}`);
  }

  return roles ?? [];
}

export async function listDesignationsDirect() {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const { data: designations, error } = await supabase
    .from("designations")
    .select("designation_id, designation_key, display_name, description, is_active")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch designations: ${error.message}`);
  }

  return designations ?? [];
}

export async function listClearancesByCampusDirect(campusName: string) {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  const { data: clearances, error } = await supabase
    .from("clearances")
    .select("*")
    .eq("campus_id", campusId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch clearances: ${error.message}`);
  }

  // Get student counts for each clearance
  const clearanceIds = (clearances ?? []).map((c: any) => c.clearance_id);
  
  const { data: studentClearances, error: scError } = await supabase
    .from("student_clearances")
    .select("clearance_id, student_clearance_id, student_clearance_statuses (status)")
    .in("clearance_id", clearanceIds);

  if (scError) {
    throw new Error(`Failed to fetch student clearances: ${scError.message}`);
  }

  // Group student clearances by clearance_id and calculate counts
  const clearanceStats = new Map<number, { students: number; cleared: number }>();
  
  for (const sc of studentClearances ?? []) {
    const clearanceId = sc.clearance_id;
    if (!clearanceStats.has(clearanceId)) {
      clearanceStats.set(clearanceId, { students: 0, cleared: 0 });
    }
    
    const stats = clearanceStats.get(clearanceId)!;
    stats.students++;
    
    // Check if all office statuses are "cleared"
    if (sc.student_clearance_statuses) {
      const allCleared = sc.student_clearance_statuses.every(
        (s: any) => s.status === "cleared"
      );
      if (allCleared) stats.cleared++;
    }
  }

  // Map clearance_id to id for compatibility with frontend components
  return (clearances ?? []).map((c: any) => {
    const stats = clearanceStats.get(c.clearance_id) ?? { students: 0, cleared: 0 };

    return {
      ...c,
      id: Number(c.clearance_id),
      schoolYear: c.school_year,
      semester: c.semester,
      campus: campusName,
      status: c.status === "open" ? "Active" : "Inactive",
      students: stats.students,
      cleared: stats.cleared,
      clearanceType: c.clearance_type as ClearanceType,
    };
  });
}

/**
 * Lists every student enrolled in a single clearance with their per-office
 * tally (cleared / pending / not cleared), so the registrar can see exactly who
 * is cleared and who is still missing for that clearance.
 */
export async function listClearanceStudentsDirect(
  clearanceId: number,
  campusName: string
): Promise<MonitoringStudent[]> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  // Confirm the clearance belongs to this campus before exposing its students.
  const { data: clearance, error: clearanceError } = await supabase
    .from("clearances")
    .select("clearance_id")
    .eq("clearance_id", clearanceId)
    .eq("campus_id", campusId)
    .maybeSingle();

  if (clearanceError) {
    throw new Error(`Failed to verify clearance: ${clearanceError.message}`);
  }
  if (!clearance) {
    throw new Error("Clearance not found for this campus.");
  }

  const { data: rows, error: rowsError } = await supabase
    .from("student_clearances")
    .select("student_clearance_id, school_id, student_clearance_statuses (status)")
    .eq("clearance_id", clearanceId);

  if (rowsError) {
    throw new Error(`Failed to fetch clearance students: ${rowsError.message}`);
  }

  const schoolIds = (rows ?? []).map((r: any) => r.school_id);
  const detailsById = new Map<
    number,
    { first_name: string; last_name: string; course: string; year_level: string }
  >();

  if (schoolIds.length > 0) {
    const { data: students, error: studentsError } = await supabase
      .from("students")
      .select("school_id, first_name, last_name, course, year_level")
      .in("school_id", schoolIds);

    if (studentsError) {
      throw new Error(`Failed to fetch student details: ${studentsError.message}`);
    }

    for (const s of students ?? []) {
      detailsById.set(s.school_id, {
        first_name: s.first_name,
        last_name: s.last_name,
        course: s.course,
        year_level: s.year_level,
      });
    }
  }

  return (rows ?? []).map((r: any) => {
    const statuses: Array<{ status: string }> = r.student_clearance_statuses ?? [];
    const cleared = statuses.filter((s) => s.status === "cleared").length;
    const notCleared = statuses.filter((s) => s.status === "not_cleared").length;
    const totalOffices = statuses.length;
    const pending = totalOffices - cleared - notCleared;
    const d = detailsById.get(r.school_id);
    const name = d
      ? `${d.first_name} ${d.last_name}`.trim()
      : `Student ${r.school_id}`;

    return {
      id: Number(r.student_clearance_id),
      studentId: String(r.school_id),
      name,
      course: d?.course ?? "—",
      year: d?.year_level ?? "—",
      campus: campusName,
      totalOffices,
      cleared,
      pending,
      notCleared,
    };
  });
}

/**
 * Lists the school year + semester roster periods the admin has imported for a
 * campus, with how many students each contains. The registrar picks one of these
 * when creating a clearance so offices display that exact imported roster.
 */
export async function listRosterPeriodsByCampusDirect(
  campusName: string
): Promise<Array<{ id: number; schoolYear: string; semester: string; students: number }>> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const { data: periods, error } = await supabase
    .from("student_roster_periods")
    .select("roster_period_id, school_year, semester")
    .eq("campus", campusName)
    .order("school_year", { ascending: false })
    .order("semester", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch roster periods: ${error.message}`);
  }

  const periodIds = (periods ?? []).map((p: any) => p.roster_period_id);
  const counts = new Map<number, number>();
  if (periodIds.length > 0) {
    const { data: members, error: membersError } = await supabase
      .from("student_roster_members")
      .select("roster_period_id")
      .in("roster_period_id", periodIds);

    if (membersError) {
      throw new Error(`Failed to count roster members: ${membersError.message}`);
    }

    for (const m of members ?? []) {
      counts.set(m.roster_period_id, (counts.get(m.roster_period_id) ?? 0) + 1);
    }
  }

  return (periods ?? []).map((p: any) => ({
    id: p.roster_period_id,
    schoolYear: p.school_year,
    semester: p.semester,
    students: counts.get(p.roster_period_id) ?? 0,
  }));
}

export async function listRosterStudentsDirect(
  campusName: string,
  filters: { q?: string; course?: string; year?: string; schoolYear?: string; semester?: string } = {}
): Promise<{ students: StudentRosterEntry[]; stats: { total: number; withAccount: number } }> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  // Fetch all students in campus
  const { data: students, error } = await supabase
    .from("students")
    .select("school_id, last_name, first_name, middle_name, sex, dob, college, course, year_level, address, status, auth_user_id, email, roster_period_id")
    .eq("campus_id", campusId)
    .eq("status", "active")
    .order("last_name", { ascending: true })
    .order("first_name", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch roster: ${error.message}`);
  }

  // Fetch all roster periods for this campus
  const { data: rosterPeriods, error: periodsError } = await supabase
    .from("student_roster_periods")
    .select("roster_period_id, school_year, semester")
    .eq("campus", campusName);

  if (periodsError) {
    throw new Error(`Failed to fetch roster periods: ${periodsError.message}`);
  }

  // Create a map of roster_period_id to school_year and semester
  const periodMap = new Map(
    (rosterPeriods ?? []).map((p) => [
      p.roster_period_id,
      { school_year: p.school_year, semester: p.semester },
    ])
  );

  // Per-period membership: a student may belong to several periods. Build one
  // roster row per (student × period) so each period keeps its own list, rather
  // than reading a single roster_period_id off the student row.
  const { data: members, error: membersError } = await supabase
    .from("student_roster_members")
    .select("roster_period_id, school_id")
    .eq("campus_id", campusId);

  if (membersError) {
    throw new Error(`Failed to fetch roster members: ${membersError.message}`);
  }

  const studentMap = new Map(
    (students ?? []).map((s) => [String(s.school_id), s])
  );

  // Resolve which students have an active (non-expired) magic link, so the
  // roster can show an "Invited" status before the student creates an account.
  const schoolIds = (students ?? []).map((s) => s.school_id);
  const linkSentIds = new Set<string>();
  if (schoolIds.length > 0) {
    const { data: links, error: linksError } = await supabase
      .from("magic_links")
      .select("school_id, expires_at")
      .in("school_id", schoolIds)
      .gt("expires_at", new Date().toISOString());

    if (linksError) {
      throw new Error(`Failed to fetch magic links: ${linksError.message}`);
    }

    for (const link of links ?? []) {
      linkSentIds.add(String(link.school_id));
    }
  }

  const toEntry = (
    student: any,
    rosterPeriod?: { school_year: string; semester: string }
  ): StudentRosterEntry => ({
    schoolId: String(student.school_id),
    lastName: student.last_name,
    firstName: student.first_name,
    middleName: student.middle_name ?? undefined,
    sex: student.sex,
    address: student.address,
    dateOfBirth: student.dob,
    college: student.college,
    course: student.course,
    yearLevel: student.year_level,
    campus: campusName,
    hasAccount: Boolean(student.auth_user_id),
    linkSent: linkSentIds.has(String(student.school_id)),
    email: student.email ?? undefined,
    schoolYear: rosterPeriod?.school_year,
    semester: rosterPeriod?.semester,
  });

  let result: StudentRosterEntry[] = [];
  const membered = new Set<string>();
  for (const m of members ?? []) {
    const student = studentMap.get(String(m.school_id));
    if (!student) continue;
    membered.add(String(m.school_id));
    result.push(toEntry(student, periodMap.get(m.roster_period_id)));
  }
  // Include students with no period membership yet (e.g. self-registered) so
  // nothing is hidden from the admin roster view.
  for (const student of students ?? []) {
    if (membered.has(String(student.school_id))) continue;
    result.push(toEntry(student));
  }

  // Apply filters
  const q = filters.q?.trim().toLowerCase();
  if (q) {
    result = result.filter(
      (s) =>
        s.schoolId.includes(q) ||
        s.lastName.toLowerCase().includes(q) ||
        s.firstName.toLowerCase().includes(q) ||
        s.course.toLowerCase().includes(q)
    );
  }

  if (filters.course && filters.course !== "all") {
    result = result.filter((s) => s.course === filters.course);
  }

  if (filters.year && filters.year !== "all") {
    result = result.filter((s) => s.yearLevel === filters.year);
  }

  if (filters.schoolYear && filters.schoolYear !== "all") {
    result = result.filter((s) => s.schoolYear === filters.schoolYear);
  }

  if (filters.semester && filters.semester !== "all") {
    result = result.filter((s) => s.semester === filters.semester);
  }

  const withAccount = students?.filter((s) => s.auth_user_id).length ?? 0;

  return {
    students: result,
    stats: {
      total: result.length,
      withAccount,
    },
  };
}

export async function getSuperAdminDashboardStatsDirect(): Promise<AdminDashboardStats> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  // Get total campuses
  const { count: campusesCount, error: campusesError } = await supabase
    .from("campuses")
    .select("*", { count: "exact", head: true });

  if (campusesError) {
    throw new Error(`Failed to fetch campuses: ${campusesError.message}`);
  }

  // Get total campus admins
  const { count: adminsCount, error: adminsError } = await supabase
    .from("campus_admins")
    .select("*", { count: "exact", head: true });

  if (adminsError) {
    throw new Error(`Failed to fetch campus admins: ${adminsError.message}`);
  }

  // Get total students with accounts
  const { count: studentsCount, error: studentsError } = await supabase
    .from("students")
    .select("*", { count: "exact", head: true })
    .not("auth_user_id", "is", null);

  if (studentsError) {
    throw new Error(`Failed to fetch students: ${studentsError.message}`);
  }

  // Get total staff with accounts
  const { count: staffCount, error: staffError } = await supabase
    .from("users")
    .select("*", { count: "exact", head: true })
    .not("auth_user_id", "is", null);

  if (staffError) {
    throw new Error(`Failed to fetch staff: ${staffError.message}`);
  }

  return [
    { label: "Total Campuses", value: String(campusesCount ?? 0), color: "bg-primary" },
    { label: "Campus Admins", value: String(adminsCount ?? 0), color: "bg-secondary" },
    { label: "Students", value: String(studentsCount ?? 0), color: "bg-success" },
    { label: "Staff", value: String(staffCount ?? 0), color: "bg-pending" },
  ];
}

export async function listCampusAdminsDirect(
  filters: {
    q?: string;
    campus?: string;
    status?: string;
  }
): Promise<CampusAdmin[]> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  let query = supabase
    .from("campus_admins")
    .select(`
      c_admin_id,
      s_admin_id,
      campus_id,
      first_name,
      last_name,
      status,
      campuses (
        id,
        name
      )
    `);

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to fetch campus admins: ${error.message}`);
  }

  const admins: CampusAdmin[] = (data ?? []).map((admin: any) => ({
    id: admin.campus_id,
    adminId: admin.c_admin_id,
    firstName: admin.first_name,
    lastName: admin.last_name,
    campus: admin.campuses?.name ?? "Unknown",
    status: admin.status === "active" ? "Active" : "Inactive",
  }));

  // Apply filters
  let result = admins;

  const q = filters.q?.trim().toLowerCase();
  if (q) {
    result = result.filter(
      (a) =>
        a.adminId.toLowerCase().includes(q) ||
        a.firstName.toLowerCase().includes(q) ||
        a.lastName.toLowerCase().includes(q) ||
        a.campus.toLowerCase().includes(q)
    );
  }

  if (filters.campus && filters.campus !== "all") {
    result = result.filter((a) => a.campus === filters.campus);
  }

  if (filters.status && filters.status !== "all") {
    result = result.filter((a) => a.status.toLowerCase() === filters.status!.toLowerCase());
  }

  return result;
}

export async function createCampusAdminDirect(input: {
  adminId: string;
  password: string;
  firstName: string;
  lastName: string;
  campus: string;
  superAdminId: string;
}): Promise<CampusAdmin> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const adminId = input.adminId.trim();
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();

  const campusId = CAMPUS_ID_BY_NAME[input.campus];
  if (!campusId) {
    throw new Error(`Campus "${input.campus}" not found.`);
  }

  // Make sure the creating super admin exists (FK target).
  const { data: superAdmin, error: superAdminError } = await supabase
    .from("super_admins")
    .select("admin_id")
    .eq("admin_id", input.superAdminId)
    .maybeSingle();

  if (superAdminError) {
    throw new Error(`Failed to verify super admin: ${superAdminError.message}`);
  }
  if (!superAdmin) {
    throw new Error("Creating super admin account was not found.");
  }

  // Reject duplicate campus admin IDs up front for a clear error.
  const { data: existing, error: existingError } = await supabase
    .from("campus_admins")
    .select("c_admin_id")
    .eq("c_admin_id", adminId)
    .maybeSingle();

  if (existingError) {
    throw new Error(`Failed to check existing admin: ${existingError.message}`);
  }
  if (existing) {
    throw new Error("A campus admin with this ID already exists.");
  }

  // Create the Supabase Auth user so the admin can log in (id@bisu.local).
  const email = `${adminId}@bisu.local`;
  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email,
    password: input.password,
    email_confirm: true,
    user_metadata: {
      login_id: adminId,
      role: ROLES.ADMIN,
      campus_id: String(campusId),
      full_name: `${firstName} ${lastName}`,
    },
  });

  if (authError || !authData?.user) {
    const msg = authError?.message ?? "No user returned";
    if (msg.includes("already been registered") || msg.includes("already registered")) {
      throw new Error(`A user with ID ${adminId} already exists.`);
    }
    throw new Error(`Failed to create auth account: ${msg}`);
  }

  const authUserId = authData.user.id;

  // Upsert the profile row FIRST: campus_admins.auth_user_id references
  // profiles(id), so the profile must exist before the campus_admins insert.
  // (An auth trigger may have already created one — upsert handles both cases.)
  const { error: profileError } = await supabase.from("profiles").upsert(
    {
      id: authUserId,
      login_id: adminId,
      role: ROLES.ADMIN,
      campus_id: campusId,
      full_name: `${firstName} ${lastName}`,
    },
    { onConflict: "id" }
  );

  if (profileError) {
    await supabase.auth.admin.deleteUser(authUserId);
    throw new Error(`Failed to create admin profile: ${profileError.message}`);
  }

  // Insert the campus_admins row, rolling back the auth user on failure.
  const { error: insertError } = await supabase.from("campus_admins").insert({
    c_admin_id: adminId,
    s_admin_id: input.superAdminId,
    auth_user_id: authUserId,
    campus_id: campusId,
    first_name: firstName,
    last_name: lastName,
    status: "active",
  });

  if (insertError) {
    await supabase.auth.admin.deleteUser(authUserId);
    throw new Error(`Failed to create campus admin: ${insertError.message}`);
  }

  return {
    id: campusId,
    adminId,
    firstName,
    lastName,
    campus: input.campus,
    status: "Active",
  };
}

export async function listOfficeEvaluationsDirect(
  campusName: string,
  officeKey: string,
  options: { schoolYear?: string; semester?: string; clearanceId?: number } = {}
) {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  // Get all clearance periods for the campus first
  const { data: periods, error: periodsError } = await supabase
    .from("clearances")
    .select("clearance_id, school_year, semester, status")
    .eq("campus_id", campusId)
    .order("created_at", { ascending: false });

  if (periodsError) {
    throw new Error(`Failed to fetch periods: ${periodsError.message}`);
  }

  // Get student counts for all periods
  const periodIds = (periods ?? []).map((p: any) => p.clearance_id);

  const { data: periodStudentCounts, error: countsError } = await supabase
    .from("student_clearances")
    .select("clearance_id")
    .in("clearance_id", periodIds);

  if (countsError) {
    throw new Error(`Failed to fetch student counts: ${countsError.message}`);
  }

  // Count students per period
  const studentCounts = new Map<number, number>();
  for (const sc of periodStudentCounts ?? []) {
    const count = studentCounts.get(sc.clearance_id) ?? 0;
    studentCounts.set(sc.clearance_id, count + 1);
  }

  const mappedPeriods = (periods ?? []).map((p: any) => ({
    id: Number(p.clearance_id),
    schoolYear: p.school_year,
    semester: p.semester,
    campus: campusName,
    status: p.status === "open" ? "Active" : "Inactive",
    students: studentCounts.get(p.clearance_id) ?? 0,
    cleared: 0,
  }));

  // Also surface the admin's imported roster periods so the office can select a
  // school year / semester and preview students even before the registrar opens
  // a clearance. Roster periods are merged in (deduped by school year + semester);
  // a real opened clearance always wins over a roster-only entry.
  const { data: rosterPeriods, error: rosterPeriodsError } = await supabase
    .from("student_roster_periods")
    .select("roster_period_id, school_year, semester")
    .eq("campus", campusName);

  if (rosterPeriodsError) {
    throw new Error(`Failed to fetch roster periods: ${rosterPeriodsError.message}`);
  }

  const periodKey = (sy: string, sem: string) => `${sy}__${sem}`;
  const allPeriods = [...mappedPeriods];
  const periodSeen = new Set(
    mappedPeriods.map((p) => periodKey(p.schoolYear, p.semester))
  );
  for (const rp of rosterPeriods ?? []) {
    const key = periodKey(rp.school_year, rp.semester);
    if (periodSeen.has(key)) continue;
    periodSeen.add(key);
    allPeriods.push({
      // Negative id so it never collides with a real clearance_id.
      id: -Number(rp.roster_period_id),
      schoolYear: rp.school_year,
      semester: rp.semester,
      campus: campusName,
      status: "Inactive",
      students: 0,
      cleared: 0,
    });
  }

  // Read-only preview of the admin-imported roster for the selected period.
  // Used when no open clearance exists for that school year / semester yet.
  const buildRosterPreview = async () => {
    const matched = (rosterPeriods ?? []).filter(
      (p) =>
        p.school_year === options.schoolYear &&
        p.semester === options.semester
    );

    let previewStudents: any[] = [];
    if (matched.length) {
      const rosterIds = matched.map((p) => p.roster_period_id);
      const { data: memberRows, error: memberRowsError } = await supabase
        .from("student_roster_members")
        .select("school_id")
        .in("roster_period_id", rosterIds);

      if (memberRowsError) {
        throw new Error(`Failed to fetch roster members: ${memberRowsError.message}`);
      }

      const memberSchoolIds = Array.from(
        new Set((memberRows ?? []).map((m: any) => m.school_id))
      );

      let rosterStudents: any[] = [];
      if (memberSchoolIds.length) {
        const { data, error: rosterStudentsError } = await supabase
          .from("students")
          .select("school_id, first_name, last_name, course, year_level")
          .eq("campus_id", campusId)
          .eq("status", "active")
          .in("school_id", memberSchoolIds)
          .order("last_name", { ascending: true })
          .order("first_name", { ascending: true });

        if (rosterStudentsError) {
          throw new Error(`Failed to fetch roster preview: ${rosterStudentsError.message}`);
        }
        rosterStudents = data ?? [];
      }

      previewStudents = rosterStudents.map((s: any, idx: number) => ({
        // Negative id marks the row as non-evaluable (UI disables actions).
        id: -(idx + 1),
        studentId: String(s.school_id),
        name: `${s.first_name} ${s.last_name}`,
        course: s.course ?? "",
        year: s.year_level ?? "",
        status: "not_cleared",
        remarks: "",
        clearanceType: clearance?.clearance_type,
      }));
    }

    return {
      clearance: null,
      students: previewStudents,
      activeClearance: null,
      periods: allPeriods,
      canEdit: false,
      isRosterPreview: true,
    };
  };

  // Get clearance for the campus (both active and inactive)
  // If clearanceId is provided, use it directly. Otherwise, filter by schoolYear/semester.
  let clearanceQuery = supabase
    .from("clearances")
    .select("*")
    .eq("campus_id", campusId);

  if (options.clearanceId) {
    clearanceQuery = clearanceQuery.eq("clearance_id", options.clearanceId);
  } else {
    if (options.schoolYear) {
      clearanceQuery = clearanceQuery.eq("school_year", options.schoolYear);
    }
    if (options.semester) {
      clearanceQuery = clearanceQuery.eq("semester", options.semester);
    }
  }

  const { data: clearance, error: clearanceError } = await clearanceQuery.limit(1).single();

  if (clearanceError) {
    // If no clearance found, return roster preview
    if (clearanceError.code === "PGRST116") {
      return await buildRosterPreview();
    }
    throw new Error(`Failed to fetch clearance: ${clearanceError.message}`);
  }

  if (!clearance) {
    return await buildRosterPreview();
  }

  // Get clearance offices for this clearance
  const { data: clearanceOffices, error: officesError } = await supabase
    .from("clearance_offices")
    .select("*")
    .eq("clearance_id", clearance.clearance_id)
    .eq("office_key", officeKey);

  if (officesError) {
    throw new Error(`Failed to fetch clearance offices: ${officesError.message}`);
  }

  const office = clearanceOffices?.[0];
  if (!office) {
    return await buildRosterPreview();
  }

  // Get student clearance statuses for this office.
  // NOTE: We deliberately avoid PostgREST nested embeds (student_clearances -> students)
  // here. Embeds depend on the foreign-key relationships being present in PostgREST's
  // schema cache, which is brittle across migrations. Instead we fetch each table
  // separately and join in JS, which works regardless of the schema cache state.
  const { data: statuses, error: statusesError } = await supabase
    .from("student_clearance_statuses")
    .select("*")
    .eq("office_id", office.office_id);

  if (statusesError) {
    throw new Error(`Failed to fetch statuses: ${statusesError.message}`);
  }

  // Resolve student_clearances -> students for the fetched statuses
  const clearanceIds = Array.from(
    new Set((statuses ?? []).map((s: any) => s.student_clearance_id).filter((v: any) => v != null))
  );

  const { data: studentClearances, error: scError } = clearanceIds.length
    ? await supabase
        .from("student_clearances")
        .select("student_clearance_id, school_id, clearance_id")
        .in("student_clearance_id", clearanceIds)
    : { data: [], error: null };

  if (scError) {
    throw new Error(`Failed to fetch student clearances: ${scError.message}`);
  }

  const schoolIds = Array.from(
    new Set((studentClearances ?? []).map((sc: any) => sc.school_id).filter((v: any) => v != null))
  );

  // Get clearance IDs to fetch clearance types
  const clearanceIdsForType = Array.from(
    new Set((studentClearances ?? []).map((sc: any) => sc.clearance_id).filter((v: any) => v != null))
  );

  // Fetch clearance types
  const { data: clearanceTypesData, error: clearanceTypesError } = clearanceIdsForType.length
    ? await supabase
        .from("clearances")
        .select("clearance_id, clearance_type")
        .in("clearance_id", clearanceIdsForType)
    : { data: [], error: null };

  if (clearanceTypesError) {
    throw new Error(`Failed to fetch clearance types: ${clearanceTypesError.message}`);
  }

  // clearance_id -> clearance_type
  const clearanceTypeMap = new Map(
    (clearanceTypesData ?? []).map((c: any) => [c.clearance_id, c.clearance_type])
  );

  const { data: studentRows, error: studentsError } = schoolIds.length
    ? await supabase
        .from("students")
        .select("school_id, last_name, first_name, middle_name, college, course, year_level")
        .in("school_id", schoolIds)
    : { data: [], error: null };

  if (studentsError) {
    throw new Error(`Failed to fetch students: ${studentsError.message}`);
  }

  // school_id -> student row
  const studentMap = new Map((studentRows ?? []).map((s: any) => [String(s.school_id), s]));
  // student_clearance_id -> { student row, clearance_type }
  const clearanceStudentMap = new Map(
    (studentClearances ?? []).map((sc: any) => [
      sc.student_clearance_id,
      {
        student: studentMap.get(String(sc.school_id)),
        clearanceType: clearanceTypeMap.get(sc.clearance_id),
      },
    ])
  );

  // Get held students for this office
  const statusIds = (statuses ?? []).map((s: any) => s.id);
  const { data: heldStudents, error: heldError } = await supabase
    .from("held_students")
    .select("student_clearance_status_id, remarks")
    .in("student_clearance_status_id", statusIds)
    .is("released_at", null);

  if (heldError) {
    throw new Error(`Failed to fetch held students: ${heldError.message}`);
  }

  const heldMap = new Map((heldStudents ?? []).map((h: any) => [h.student_clearance_status_id, h.remarks]));

  const students = (statuses ?? [])
    .map((status: any) => {
      const clearanceStudentData = clearanceStudentMap.get(status.student_clearance_id);
      // Skip statuses with no matching student record (orphaned rows) — the
      // table should reflect actual student data only.
      if (!clearanceStudentData || !clearanceStudentData.student) return null;
      const student = clearanceStudentData.student;
      const holdRemarks = heldMap.get(status.id);
      return {
        id: Number(status.id),
        studentId: String(student.school_id),
        name: `${student.first_name} ${student.last_name}`,
        course: student.course ?? "",
        year: student.year_level ?? "",
        status: holdRemarks ? "hold" : status.status,
        remarks: holdRemarks || status.remarks,
        clearanceType: clearanceStudentData.clearanceType,
      };
    })
    .filter((s: any): s is NonNullable<typeof s> => s !== null);

  // Calculate student count for the current clearance
  const clearanceStudentCount = clearance ? (
    await supabase
      .from("student_clearances")
      .select("count", { count: "exact", head: true })
      .eq("clearance_id", clearance.clearance_id)
  ).count ?? 0 : 0;

  return {
    clearance: clearance ? {
      id: Number(clearance.clearance_id),
      schoolYear: clearance.school_year,
      semester: clearance.semester,
      campus: campusName,
      status: clearance.status === "open" ? "Active" : "Inactive",
      students: clearanceStudentCount,
      cleared: 0,
    } : null,
    students,
    activeClearance: clearance ? {
      id: Number(clearance.clearance_id),
      schoolYear: clearance.school_year,
      semester: clearance.semester,
      campus: campusName,
      status: clearance.status === "open" ? "Active" : "Inactive",
      students: clearanceStudentCount,
      cleared: 0,
    } : null,
    periods: allPeriods,
    canEdit: clearance?.status === "open",
    isRosterPreview: false,
  };
}

export async function getStudentClearanceDirect(
  userId: string,
  campusName: string,
  options: { clearanceId?: number; year?: string } = {}
) {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  // Handle both campus name and campus ID (for backward compatibility)
  let campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    // Try parsing as numeric ID
    const numericId = Number.parseInt(campusName, 10);
    if (!Number.isNaN(numericId)) {
      campusId = numericId;
    }
  }
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  // Resolve the student's school_id. A UUID userId is a real profile id
  // (password login); a numeric userId is a school_id directly (magic-link
  // session, which intentionally has no auth.users / profiles row).
  const looksLikeUuid = userId.includes("-");
  let schoolId: string;
  if (looksLikeUuid) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("login_id")
      .eq("id", userId)
      .maybeSingle();

    if (profileError) {
      throw new Error(`Failed to fetch profile: ${profileError.message}`);
    }

    if (!profile?.login_id) {
      throw new Error("Student ID not found in profile.");
    }

    schoolId = profile.login_id;
  } else {
    schoolId = userId;
  }

  // Get the student
  const { data: student, error: studentError } = await supabase
    .from("students")
    .select("*")
    .eq("school_id", Number.parseInt(schoolId, 10))
    .eq("campus_id", campusId)
    .maybeSingle();

  if (studentError) {
    throw new Error(`Failed to fetch student: ${studentError.message}`);
  }

  if (!student) {
    throw new Error("Student not found.");
  }

  // Get all clearances for the campus (not just open ones) so students can view their history
  // If year parameter is provided, filter by that academic year
  let clearancesQuery = supabase
    .from("clearances")
    .select("*")
    .eq("campus_id", campusId);
  
  if (options.year) {
    // Parse year parameter (format: "2027-2028 - 1")
    const [schoolYear, semester] = options.year.split(' - ');
    if (schoolYear && semester) {
      clearancesQuery = clearancesQuery.eq("school_year", schoolYear).eq("semester", semester);
    }
  }
  
  const { data: clearances, error: clearancesError } = await clearancesQuery.order("created_at", { ascending: false });

  if (clearancesError) {
    throw new Error(`Failed to fetch clearances: ${clearancesError.message}`);
  }

  // Find which clearances the student is enrolled in
  let clearance = null;
  let studentClearance = null;
  let studentClearances: any[] = [];
  if (clearances && clearances.length > 0) {
    const clearanceIds = clearances.map((c: any) => c.clearance_id);
    const { data: fetchedStudentClearances, error: scError } = await supabase
      .from("student_clearances")
      .select("*")
      .eq("school_id", student.school_id)
      .in("clearance_id", clearanceIds);

    if (scError) {
      throw new Error(`Failed to fetch student clearances: ${scError.message}`);
    }

    // Store all student clearances
    studentClearances = fetchedStudentClearances ?? [];

    // If a specific clearanceId is provided, use that one
    if (options.clearanceId) {
      const targetClearance = studentClearances.find((sc) => sc.clearance_id === options.clearanceId);
      if (targetClearance) {
        clearance = clearances.find((c: any) => c.clearance_id === targetClearance.clearance_id);
        studentClearance = targetClearance;
      } else {
        // If the specified clearance is not found in student's enrollments,
        // fall back to the first enrolled clearance to avoid showing incorrect data
        if (studentClearances.length > 0) {
          clearance = clearances.find((c: any) => c.clearance_id === studentClearances[0].clearance_id);
          studentClearance = studentClearances[0];
        }
      }
    } else {
      // Get the first clearance the student is enrolled in (default selection)
      if (studentClearances.length > 0) {
        clearance = clearances.find((c: any) => c.clearance_id === studentClearances[0].clearance_id);
        studentClearance = studentClearances[0];
      }
    }
  }

  if (!clearance) {
    return {
      studentInfo: {
        studentId: String(student.school_id),
        name: `${student.first_name} ${student.last_name}`,
        course: student.course,
        year: student.year_level,
      },
      clearanceData: {
        schoolYear: "",
        semester: "",
        totalOffices: 0,
        cleared: 0,
        pending: 0,
        notCleared: 0,
      },
      offices: [],
      requirements: [],
    };
  }

  // Get clearance offices
  const { data: clearanceOffices, error: coError } = await supabase
    .from("clearance_offices")
    .select("*")
    .eq("clearance_id", clearance.clearance_id);

  if (coError) {
    throw new Error(`Failed to fetch clearance offices: ${coError.message}`);
  }

  // Get active staff users for this campus to filter offices
  const { data: activeStaff, error: activeStaffError } = await supabase
    .from("users")
    .select("ismis_id, office")
    .eq("campus_id", campusId)
    .eq("role", "office")
    .eq("is_active", true);

  if (activeStaffError) {
    throw new Error(`Failed to fetch active staff users: ${activeStaffError.message}`);
  }

  // Update existing clearance offices to link them to staff users (if not already linked)
  for (const co of clearanceOffices ?? []) {
    const staffUser = (activeStaff ?? []).find((s) => s.office === co.office_key);
    if (staffUser && !co.staff_ismis_id) {
      await supabase
        .from("clearance_offices")
        .update({ staff_ismis_id: staffUser.ismis_id })
        .eq("office_id", co.office_id);
    }
  }

  // Show every role on the clearance, ordered as the registrar arranged them.
  // Roles without a linked account simply stay pending until one is linked.
  const filteredOffices = [...(clearanceOffices ?? [])].sort(
    (a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
  );

  // Get student clearance statuses
  const { data: statuses, error: statusesError } = await supabase
    .from("student_clearance_statuses")
    .select("*")
    .eq("student_clearance_id", studentClearance?.student_clearance_id);

  if (statusesError) {
    throw new Error(`Failed to fetch statuses: ${statusesError.message}`);
  }

  const offices = filteredOffices.map((co: any) => {
    const status = (statuses ?? []).find((s: any) => s.office_id === co.office_id);
    // Convert database status to display format
    // Default to "Not Cleared" if no status record exists
    let statusUpper = "Not Cleared";
    if (status?.status) {
      if (status.status === "cleared") {
        statusUpper = "Cleared";
      } else if (status.status === "hold") {
        statusUpper = "Hold";
      } else if (status.status === "not_cleared" || status.status === "pending") {
        // Treat "pending" as "Not Cleared" for display and counting
        statusUpper = "Not Cleared";
      } else {
        // Fallback: capitalize first letter and replace underscores with spaces
        statusUpper = status.status.charAt(0).toUpperCase() + status.status.slice(1).replace(/_/g, ' ');
      }
    }
    // Only show cleared date if status is actually "Cleared"
    const clearedDate = statusUpper === "Cleared" ? (status?.cleared_at ?? null) : null;
    return {
      id: Number(co.office_id),
      name: co.office_name,
      status: statusUpper as "Cleared" | "Pending" | "Not Cleared" | "Hold",
      remarks: status?.remarks ?? "",
      clearedDate,
      headName: co.head_name ?? "",
    };
  });

  const cleared = offices.filter((o) => o.status === "Cleared").length;
  const pending = offices.filter((o) => o.status === "Hold").length;
  const notCleared = offices.filter((o) => o.status === "Not Cleared").length;

  // Map each office_key to whether this student is already cleared by that
  // office, so requirements can show a "complied" indicator.
  const clearedByOfficeKey = new Map<string, boolean>();
  for (const co of filteredOffices as any[]) {
    const status = (statuses ?? []).find((s: any) => s.office_id === co.office_id);
    clearedByOfficeKey.set(co.office_key, status?.status === "cleared");
  }

  // Requirements broadcast by the offices in this student's clearance.
  const officeKeyList = Array.from(
    new Set(filteredOffices.map((co: any) => co.office_key))
  );
  let requirements: any[] = [];
  if (officeKeyList.length) {
    const { data: requirementRows, error: requirementsError } = await supabase
      .from("office_requirements")
      .select("requirement_id, title, description, office_key, office_name, created_at")
      .eq("campus_id", campusId)
      .in("office_key", officeKeyList)
      .order("created_at", { ascending: false });

    if (requirementsError) {
      throw new Error(`Failed to fetch requirements: ${requirementsError.message}`);
    }

    requirements = (requirementRows ?? []).map((r: any) => ({
      id: Number(r.requirement_id),
      title: r.title,
      description: r.description ?? "",
      officeKey: r.office_key,
      officeName: r.office_name,
      createdAt: r.created_at ?? null,
      complied: clearedByOfficeKey.get(r.office_key) ?? false,
    }));
  }

  return {
    studentInfo: {
      studentId: String(student.school_id),
      name: `${student.first_name} ${student.last_name}`,
      course: student.course,
      year: student.year_level,
    },
    clearanceData: {
      schoolYear: clearance.school_year,
      semester: clearance.semester,
      totalOffices: offices.length,
      cleared,
      pending,
      notCleared,
      clearanceType: clearance.clearance_type,
    },
    offices,
    requirements,
    // Return ALL clearances for the selected period (not just ones student is enrolled in)
    // so students can see all available clearance types and switch between them
    allClearances: clearances.map((c: any) => ({
      clearanceId: c.clearance_id,
      schoolYear: c.school_year,
      semester: c.semester,
      clearanceType: c.clearance_type,
    })),
  };
}

/** Requirements created by a single office (its own dashboard list). */
export async function listOfficeRequirementsDirect(
  campusName: string,
  officeKey: string
) {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }
  if (!officeKey) return [];

  const { data, error } = await supabase
    .from("office_requirements")
    .select("requirement_id, title, description, office_key, office_name, created_at")
    .eq("campus_id", campusId)
    .eq("office_key", officeKey)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch requirements: ${error.message}`);
  }

  return (data ?? []).map((r: any) => ({
    id: Number(r.requirement_id),
    title: r.title,
    description: r.description ?? "",
    officeKey: r.office_key,
    officeName: r.office_name,
    createdAt: r.created_at ?? null,
  }));
}

/** Campus-scoped master offices list (replaces the hardcoded OFFICE_DEPARTMENTS). */
export async function listOfficesDirect(campusName: string): Promise<
  { id: number; officeKey: string; title: string; isActive: boolean; sortOrder: number }[]
> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  const { data, error } = await supabase
    .from("offices")
    .select("office_id, office_key, title, is_active, sort_order")
    .eq("campus_id", campusId)
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch offices: ${error.message}`);
  }

  return (data ?? []).map((o: any) => ({
    id: Number(o.office_id),
    officeKey: o.office_key,
    title: o.title,
    isActive: o.is_active,
    sortOrder: o.sort_order ?? 0,
  }));
}

/** Campus-scoped departments list (dynamic department management). */
export async function listDepartmentsDirect(campusName: string): Promise<
  { id: number; departmentKey: string; title: string; isActive: boolean; sortOrder: number }[]
> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  const { data, error } = await supabase
    .from("departments")
    .select("department_id, department_key, title, is_active, sort_order")
    .eq("campus_id", campusId)
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch departments: ${error.message}`);
  }

  return (data ?? []).map((d: any) => ({
    id: Number(d.department_id),
    departmentKey: d.department_key,
    title: d.title,
    isActive: d.is_active,
    sortOrder: d.sort_order ?? 0,
  }));
}

/** Campus-scoped ranks list (dynamic rank management). */
export async function listRanksDirect(campusName: string): Promise<
  { id: number; rankKey: string; title: string; isActive: boolean; sortOrder: number }[]
> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  const { data, error } = await supabase
    .from("ranks")
    .select("rank_id, rank_key, title, is_active, sort_order")
    .eq("campus_id", campusId)
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch ranks: ${error.message}`);
  }

  return (data ?? []).map((r: any) => ({
    id: Number(r.rank_id),
    rankKey: r.rank_key,
    title: r.title,
    isActive: r.is_active,
    sortOrder: r.sort_order ?? 0,
  }));
}

export async function listSystemsDirect(campusName: string): Promise<SystemRow[]> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  const { data, error } = await supabase
    .from("systems")
    .select("*")
    .eq("campus_id", campusId)
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch systems: ${error.message}`);
  }

  return data.map((s) => ({
    id: s.id,
    systemKey: s.system_key,
    title: s.title,
    isActive: s.is_active,
    sortOrder: s.sort_order ?? 0,
    campusId: s.campus_id,
  }));
}

export async function listOfficesWithHeadsDirect(campusName: string): Promise<{ officeKey: string; title: string; headName: string }[]> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  // Fetch offices and users separately, then join in JavaScript
  const [officesResult, usersResult] = await Promise.all([
    supabase
      .from("offices")
      .select("office_key, title")
      .eq("campus_id", campusId)
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("users")
      .select("office, first_name, last_name, campus_id")
      .eq("campus_id", campusId)
      .eq("role", "office")
      .eq("is_active", true),
  ]);

  if (officesResult.error) {
    throw new Error(`Failed to fetch offices: ${officesResult.error.message}`);
  }

  if (usersResult.error) {
    throw new Error(`Failed to fetch users: ${usersResult.error.message}`);
  }

  const offices = officesResult.data ?? [];
  const users = usersResult.data ?? [];

  // Create a map of office key to head name
  const officeToHeadMap = new Map<string, string>();
  users.forEach((u: any) => {
    if (u.office) {
      officeToHeadMap.set(u.office, `${u.first_name} ${u.last_name}`);
    }
  });

  // Join offices with their heads
  return offices.map((o: any) => ({
    officeKey: o.office_key,
    title: o.title,
    headName: officeToHeadMap.get(o.office_key) ?? "",
  }));
}

/** Default role template for a clearance type (admin-managed master list). */
export async function listClearanceTypeTemplateDirect(
  campusName: string,
  type: string
): Promise<{ officeKey: string; title: string; sortOrder: number }[]> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  // Fetch template rows and offices separately, then join in JS
  // (no FK relationship exists between the tables)
  const [templateData, officesData] = await Promise.all([
    supabase
      .from("clearance_type_offices")
      .select("office_key, title_override, sort_order")
      .eq("campus_id", campusId)
      .eq("clearance_type", type)
      .order("sort_order", { ascending: true }),
    supabase
      .from("offices")
      .select("office_key, title")
      .eq("campus_id", campusId),
  ]);

  if (templateData.error) {
    throw new Error(`Failed to fetch clearance template: ${templateData.error.message}`);
  }

  if (officesData.error) {
    throw new Error(`Failed to fetch offices: ${officesData.error.message}`);
  }

  const officeMap = new Map(
    (officesData.data ?? []).map((o: any) => [o.office_key, o.title])
  );

  return (templateData.data ?? []).map((row: any) => {
    const officeTitle = officeMap.get(row.office_key);
    return {
      officeKey: row.office_key,
      title: row.title_override ?? officeTitle ?? row.office_key,
      sortOrder: row.sort_order ?? 0,
    };
  });
}
