import { createAdminClient } from "@/lib/supabase/admin";
import { CAMPUS_ID_BY_NAME, CAMPUS_NAME_BY_ID, ROLES, ROLE_LABELS, getOfficeLabel, type Role } from "@/lib/constants";
import type { AdminDashboardStats, AdminUser, StudentRosterEntry, CampusAdmin, MonitoringStudent, ClearanceType, ClearanceRoleLine } from "@/types/eclearance";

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
  collegeId?: number | null;
};

export type CollegeRow = {
  id: number;
  collegeKey: string;
  title: string;
  isActive: boolean;
  sortOrder: number;
};

export type OrganizationRow = {
  id: number;
  organizationCode: string;
  title: string;
  description: string | null;
  isActive: boolean;
  sortOrder: number;
};

export type SavedTemplate = {
  id: number;
  name: string;
  clearanceType: string;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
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
    .select("user_id, username, email, first_name, middle_name, last_name, role, is_active, ismis_id, designation_id, office, rei_sub_department, department_id, postgraduate_education_id, college_id, campus_id, systems, created_at");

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

  // Fetch college names for mapping
  const { data: colleges } = await supabase.from("colleges").select("id, title");
  const collegeMap = new Map((colleges ?? []).map((c) => [c.id, c.title]));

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
      const collegeName = user.college_id ? collegeMap.get(user.college_id) : undefined;

      const middleName = user.middle_name ? ` (${user.middle_name})` : "";
      const fullName = `${user.last_name}, ${user.first_name}${middleName}`;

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
        collegeId: user.college_id,
        college: collegeName,
      });
    });
  }

  // Sort users by lastname ascending
  users.sort((a, b) => a.name.localeCompare(b.name));

  // Apply filters
  let result = users;

  const q = filters.q?.trim().toLowerCase();
  if (q) {
    result = result.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        (u.studentId && u.studentId.toLowerCase().includes(q)) ||
        (u.ismisId && u.ismisId.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q))
    );
  }

  if (filters.role) {
    result = result.filter((u) => u.role === filters.role);
  }

  if (filters.campus) {
    result = result.filter((u) => u.campus === filters.campus);
  }

  if (filters.status) {
    result = result.filter((u) => u.status === filters.status);
  }

  return result;
}

export async function listOfficeSubUsersDirect(
  filters: {
    q?: string;
    status?: string;
  },
  campusScope: string,
  officeScope: string
): Promise<AdminUser[]> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusScope];
  if (!campusId) {
    throw new Error(`Campus "${campusScope}" not found.`);
  }

  // Fetch sub-users from the office_sub_users table for the specific office
  let query = supabase
    .from("office_sub_users")
    .select("sub_user_id, campus_id, office_key, organization_id, first_name, middle_name, last_name, email, ismis_id, is_countersigner, is_active, created_at, position_id")
    .eq("campus_id", campusId)
    .eq("office_key", officeScope);

  const { data: subUsersData } = await query;

  // Fetch campus names for mapping
  const { data: campuses } = await supabase.from("campuses").select("id, name");
  const campusMap = new Map((campuses ?? []).map((c) => [c.id, c.name]));

  // Fetch office titles for mapping
  const { data: offices } = await supabase.from("offices").select("office_key, title");
  const officeTitleMap = new Map((offices ?? []).map((o) => [o.office_key, o.title]));

  // Fetch organization names for mapping
  const { data: organizations } = await supabase.from("organizations").select("organization_id, title");
  const organizationMap = new Map((organizations ?? []).map((o) => [o.organization_id, o.title]));

  // Fetch position names for mapping
  const { data: positions } = await supabase.from("positions").select("position_id, title");
  const positionMap = new Map((positions ?? []).map((p) => [p.position_id, p.title]));

  const users: AdminUser[] = [];

  // Convert sub-users to AdminUser
  if (subUsersData) {
    subUsersData.forEach((subUser) => {
      const officeTitle = officeTitleMap.get(subUser.office_key);
      const organizationName = subUser.organization_id ? organizationMap.get(subUser.organization_id) : undefined;
      const positionName = subUser.position_id ? positionMap.get(subUser.position_id) : undefined;

      const middleName = subUser.middle_name ? ` (${subUser.middle_name})` : "";
      const fullName = `${subUser.last_name}, ${subUser.first_name}${middleName}`;

      users.push({
        id: subUser.sub_user_id,
        name: fullName,
        role: "office",
        roles: ["office"],
        campus: campusMap.get(subUser.campus_id) ?? "Unknown",
        status: subUser.is_active ? "Active" : "Inactive",
        ismisId: subUser.ismis_id,
        email: subUser.email,
        office: subUser.office_key,
        officeTitle: officeTitle ?? undefined,
        organization: organizationName ?? undefined,
        position: positionName ?? undefined,
        isCountersigner: subUser.is_countersigner,
      });
    });
  }

  // Sort users by lastname ascending
  users.sort((a, b) => a.name.localeCompare(b.name));

  // Apply filters
  let result = users;

  const q = filters.q?.trim().toLowerCase();
  if (q) {
    result = result.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        (u.ismisId && u.ismisId.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q))
    );
  }

  if (filters.status) {
    result = result.filter((u) => u.status === filters.status);
  }

  return result;
}

export async function listExecutiveBoardDirect(subUserId: number): Promise<
  Array<{
    id: number;
    position: string;
    name: string;
    email: string;
    ismisId: string;
    isActive: boolean;
    organization?: string;
    department?: string;
  }>
> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  // Get the organization_id from the sub-user
  const { data: subUser } = await supabase
    .from("office_sub_users")
    .select("organization_id")
    .eq("sub_user_id", subUserId)
    .single();

  if (!subUser || !subUser.organization_id) {
    return [];
  }

  // Fetch executive board members for the organization with organization and department info
  const { data: boardMembers } = await supabase
    .from("executive_board")
    .select(`
      board_member_id,
      position,
      first_name,
      last_name,
      middle_name,
      email,
      ismis_id,
      is_active,
      organizations (title),
      departments (title)
    `)
    .eq("organization_id", subUser.organization_id)
    .order("position", { ascending: true });

  const members = (boardMembers || []).map((member: any) => {
    const middleName = member.middle_name ? ` (${member.middle_name})` : "";
    const fullName = `${member.last_name}, ${member.first_name}${middleName}`;

    return {
      id: member.board_member_id,
      position: member.position,
      name: fullName,
      email: member.email,
      ismisId: member.ismis_id,
      isActive: member.is_active,
      organization: member.organizations?.title,
      department: member.departments?.title,
    };
  });

  return members;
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
  // Fetch offices to map office keys to titles
  const supabase = createAdminClient();
  if (!supabase) {
    return users.filter((u) => {
      const role = u.role.toLowerCase();
      const isStaff = !role.includes("student") && !role.includes("campus_admin");
      const hasUECS = u.systemAccess?.includes("uecs");
      return isStaff && hasUECS;
    });
  }

  // Fetch all offices without campus filter to ensure we get all possible office keys
  const { data: offices } = await supabase.from("offices").select("office_key, title");
  const officeMap = new Map((offices ?? []).map((o: any) => [o.office_key, o.title]));

  // Show all staff (excluding students and campus admins) who have UECS access
  return users.filter((u) => {
    const role = u.role.toLowerCase();
    const isStaff = !role.includes("student") && !role.includes("campus_admin");
    const hasUECS = u.systemAccess?.includes("uecs");
    return isStaff && hasUECS;
  }).map((u) => {
    const mappedTitle = u.office ? officeMap.get(u.office) : null;
    return {
      ...u,
      officeTitle: mappedTitle || u.office
    };
  });
}

export async function listAllStaffWithUECSAccess(
  filters: {
    q?: string;
    campus?: string;
    status?: string;
    office?: string;
  },
  campusScope?: string
): Promise<AdminUser[]> {
  const users = await listAdminUsersDirect(filters, campusScope);
  // Show all staff (excluding students) who have UECS access
  return users.filter((u) => {
    const role = u.role.toLowerCase();
    const isStaff = !role.includes("student") && !role.includes("campus_admin");
    const hasUECS = u.systemAccess?.includes("uecs");
    return isStaff && hasUECS;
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

  // Get all clearance offices for this office
  // Show clearances where this office has a role, even if no staff is assigned yet
  const { data: clearanceOffices, error: coError } = await supabase
    .from("clearance_offices")
    .select("clearance_id, office_key")
    .eq("office_key", officeKey);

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

export async function listUsersWithSystemAccessDirect(system: string) {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const { data: users, error } = await supabase
    .from("users")
    .select("user_id, username, first_name, last_name, email, office, systems")
    .eq("is_active", true)
    .contains("systems", [system]);

  if (error) {
    throw new Error(`Failed to fetch users with system access: ${error.message}`);
  }

  return users ?? [];
}

export async function listUsersByOfficeAndDesignationDirect(office: string, designationId: number) {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const { data: users, error } = await supabase
    .from("users")
    .select("user_id, username, first_name, last_name, email, office, designation_id")
    .eq("is_active", true)
    .eq("office", office)
    .eq("designation_id", designationId);

  if (error) {
    throw new Error(`Failed to fetch users by office and designation: ${error.message}`);
  }

  return users ?? [];
}

export async function listCollegeDeanAssignmentsDirect(campusName: string) {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  // Query users table for deans with college assignments
  const { data: deans, error } = await supabase
    .from("users")
    .select("user_id, ismis_id, first_name, last_name, email, college_id")
    .eq("campus_id", campusId)
    .eq("office", "dean")
    .eq("is_active", true);

  if (error) {
    throw new Error(`Failed to fetch college dean assignments: ${error.message}`);
  }

  // Get college IDs from deans
  const collegeIds = (deans ?? [])
    .filter((d: any) => d.college_id)
    .map((d: any) => d.college_id);

  // Query colleges table for college details
  const { data: colleges } = await supabase
    .from("colleges")
    .select("id, college_key, title")
    .eq("campus_id", campusId)
    .in("id", collegeIds);

  const collegeMap = new Map((colleges ?? []).map((c: any) => [c.id, c]));

  return (deans ?? [])
    .filter((d: any) => d.college_id) // Only include deans with college assignments
    .map((d: any) => {
      const college = collegeMap.get(d.college_id);
      return {
        collegeId: d.college_id,
        collegeKey: college?.college_key,
        collegeTitle: college?.title,
        deanIsmisId: d.ismis_id,
        deanUserId: d.user_id,
        deanFirstName: d.first_name,
        deanLastName: d.last_name,
        deanEmail: d.email,
      };
    });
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
      clearanceId,
      schoolYear: "",
      semester: "",
      totalOffices,
      cleared,
      pending,
      notCleared,
      officeStatuses: [],
    };
  });
}

/**
 * Fetches monitoring data for registrar with detailed office statuses.
 * Filters by school year and semester to show only the selected clearance period.
 */
export async function listMonitoringStudentsDirect(
  campusName: string,
  schoolYear: string,
  semester: string,
  clearanceType?: string | null
): Promise<MonitoringStudent[]> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  // Get the clearance ID(s) for the specified school year and semester
  // If clearanceType is specified, filter by it; otherwise get all clearances for the period
  let query = supabase
    .from("clearances")
    .select("clearance_id, clearance_type, school_year, semester")
    .eq("campus_id", campusId)
    .eq("school_year", schoolYear)
    .eq("semester", semester);
  
  if (clearanceType) {
    query = query.eq("clearance_type", clearanceType);
  }
  
  console.log(`Querying clearances for campus=${campusName}, schoolYear=${schoolYear}, semester=${semester}, clearanceType=${clearanceType}`);
  
  const { data: clearances, error: clearanceError } = await query
    .order("clearance_id", { ascending: false });

  if (clearanceError) {
    throw new Error(`Failed to fetch clearance: ${clearanceError.message}`);
  }

  console.log(`Found ${clearances?.length || 0} clearances:`, clearances);

  if (!clearances || clearances.length === 0) {
    // Log available clearances for debugging
    const { data: allClearances } = await supabase
      .from("clearances")
      .select("clearance_id, school_year, semester, clearance_type, status")
      .eq("campus_id", campusId)
      .order("school_year", { ascending: false });
    
    console.error(`No clearance found for campus=${campusName} (id=${campusId}), schoolYear=${schoolYear}, semester=${semester}, clearanceType=${clearanceType}`);
    console.error(`Available clearances:`, allClearances);
    
    return []; // No clearance for this period
  }

  // If multiple clearances exist for the period (different types), fetch students from all of them
  const clearanceIds = clearances.map((c: any) => c.clearance_id);
  
  // Create a map of clearance_id to clearance_type
  const clearanceTypeMap = new Map(
    clearances.map((c: any) => [c.clearance_id, c.clearance_type])
  );

  // Fetch student clearances with office statuses from all matching clearances
  const { data: studentClearances, error: scError } = await supabase
    .from("student_clearances")
    .select(`
      student_clearance_id,
      clearance_id,
      school_id,
      updated_at,
      student_clearance_statuses (
        office_id,
        status,
        cleared_at,
        remarks,
        countersign_status,
        countersigned_at,
        countersigned_by,
        countersign_remarks,
        flagged_at,
        flagged_remarks,
        flagger_name,
        executive_flagged_at,
        executive_flagged_remarks,
        executive_flagger_name
      )
    `)
    .in("clearance_id", clearanceIds);

  if (scError) {
    throw new Error(`Failed to fetch student clearances: ${scError.message}`);
  }

  const schoolIds = (studentClearances ?? []).map((r: any) => r.school_id);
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

  // Fetch office details for all offices in these clearances
  const { data: clearanceOffices, error: coError } = await supabase
    .from("clearance_offices")
    .select("office_id, office_key, office_name, clearance_id")
    .in("clearance_id", clearanceIds);

  if (coError) {
    throw new Error(`Failed to fetch clearance offices: ${coError.message}`);
  }

  const officeMap = new Map(
    (clearanceOffices ?? []).map((co: any) => [
      co.office_id,
      { officeKey: co.office_key, officeName: co.office_name },
    ])
  );

  // Group student clearances by school_id to deduplicate students
  const studentClearancesMap = new Map<number, any[]>();
  for (const sc of studentClearances ?? []) {
    if (!studentClearancesMap.has(sc.school_id)) {
      studentClearancesMap.set(sc.school_id, []);
    }
    studentClearancesMap.get(sc.school_id)!.push(sc);
  }

  // Build monitoring students with combined office statuses from all clearance types
  const result: MonitoringStudent[] = [];
  for (const [schoolId, scList] of studentClearancesMap.entries()) {
    // Combine all office statuses from all clearance types for this student
    const allStatuses: any[] = [];
    for (const sc of scList) {
      const statuses = sc.student_clearance_statuses ?? [];
      allStatuses.push(...statuses);
    }

    // Deduplicate office statuses by office_id (in case same office appears in multiple clearance types)
    const uniqueStatuses = new Map<number, any>();
    for (const s of allStatuses) {
      // Keep the most recent status (cleared > not_cleared > pending > hold)
      const existing = uniqueStatuses.get(s.office_id);
      if (!existing) {
        uniqueStatuses.set(s.office_id, s);
      } else {
        // Priority: cleared > not_cleared > pending > hold
        const priority: Record<string, number> = { cleared: 4, not_cleared: 3, pending: 2, hold: 1 };
        if (priority[s.status] > priority[existing.status]) {
          uniqueStatuses.set(s.office_id, s);
        }
      }
    }

    const statuses = Array.from(uniqueStatuses.values());
    const cleared = statuses.filter((s: any) => s.status === "cleared").length;
    const notCleared = statuses.filter((s: any) => s.status === "not_cleared").length;
    const totalOffices = statuses.length;
    const pending = totalOffices - cleared - notCleared;
    const d = detailsById.get(schoolId);
    const name = d
      ? `${d.first_name} ${d.last_name}`.trim()
      : `Student ${schoolId}`;
    
    // Use the first clearance's type (or combine if needed)
    const studentClearanceType = clearanceTypeMap.get(scList[0].clearance_id) ?? "UNKNOWN";

    // Map office statuses with office details
    const officeStatuses = statuses.map((s: any) => {
      const officeInfo = officeMap.get(s.office_id);
      return {
        officeId: s.office_id,
        officeKey: officeInfo?.officeKey ?? "",
        officeName: officeInfo?.officeName ?? "Unknown Office",
        status: (s.status === "cleared" ? "Cleared" :
                s.status === "not_cleared" ? "Not Cleared" :
                s.status === "hold" ? "Hold" : "Pending") as "Cleared" | "Not Cleared" | "Hold" | "Pending",
        clearedAt: s.cleared_at,
        remarks: s.remarks,
        countersignStatus: s.countersign_status,
        countersignedAt: s.countersigned_at,
        countersignedBy: s.countersigned_by,
        countersignRemarks: s.countersign_remarks,
        flaggedAt: s.flagged_at,
        flaggedRemarks: s.flagged_remarks,
        flaggerName: s.flagger_name,
        executiveFlaggedAt: s.executive_flagged_at,
        executiveFlaggedRemarks: s.executive_flagged_remarks,
        executiveFlaggerName: s.executive_flagger_name,
      };
    });

    result.push({
      id: Number(scList[0].student_clearance_id),
      studentId: String(schoolId),
      name,
      course: d?.course ?? "—",
      year: d?.year_level ?? "—",
      campus: campusName,
      clearanceId: scList[0].clearance_id,
      schoolYear,
      semester,
      clearanceType: studentClearanceType,
      totalOffices,
      cleared,
      pending,
      notCleared,
      lastUpdated: scList[0].updated_at,
      officeStatuses,
    });
  }

  return result;
}

/**
 * Gets the active clearance for a campus (status = 'open')
 */
export async function getActiveClearanceDirect(
  campusName: string
): Promise<{ clearance_id: number; school_year: string; semester: string; clearance_type: string } | null> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  const { data: clearance, error } = await supabase
    .from("clearances")
    .select("clearance_id, school_year, semester, clearance_type")
    .eq("campus_id", campusId)
    .eq("status", "open")
    .order("clearance_id", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch active clearance: ${error.message}`);
  }

  return clearance;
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

  // Get all campus-wide active clearances (status = 'open')
  const { data: campusActiveClearances, error: activeError } = await supabase
    .from("clearances")
    .select("clearance_id, school_year, semester, clearance_type")
    .eq("campus_id", campusId)
    .eq("status", "open")
    .order("clearance_id", { ascending: false });

  if (activeError) {
    throw new Error(`Failed to fetch active clearances: ${activeError.message}`);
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
    console.warn(`Office "${officeKey}" not found in clearance_offices for clearance_id ${clearance.clearance_id}. Returning empty result.`);
    return {
      clearance: null,
      students: [],
      activeClearance: null,
      periods: allPeriods,
      canEdit: false,
      isRosterPreview: false,
    };
  }

  // Get student clearance statuses for this office.
  // NOTE: We deliberately avoid PostgREST nested embeds (student_clearances -> students)
  // here. Embeds depend on the foreign-key relationships being present in PostgREST's
  // schema cache, which is brittle across migrations. Instead we fetch each table
  // separately and join in JS, which works regardless of the schema cache state.
  const { data: statuses, error: statusesError } = await supabase
    .from("student_clearance_statuses")
    .select("*, assigned_sub_user_id, sub_user_approved_at, sub_user_approved_by, sub_user_approval_remarks")
    .eq("office_id", office.office_id);

  // Get sub-user assignments from student_sub_user_assignments table
  const assignmentStatusIds = (statuses ?? []).map((s: any) => s.id);
  const { data: assignments, error: assignmentsError } = assignmentStatusIds.length
    ? await supabase
        .from("student_sub_user_assignments")
        .select("assignment_id, student_clearance_status_id, sub_user_id, position_id, approval_order, approved_at, approved_by, approval_remarks")
        .in("student_clearance_status_id", assignmentStatusIds)
    : { data: [], error: null };

  // Get assigned sub-users from assignments
  const assignedSubUserIds = (assignments ?? [])
    .map((a: any) => a.sub_user_id)
    .filter((v: any) => v != null);

  const { data: subUsers, error: subUsersError } = assignedSubUserIds.length
    ? await supabase
        .from("office_sub_users")
        .select("sub_user_id, first_name, last_name, organization_id, position_id")
        .in("sub_user_id", assignedSubUserIds)
    : { data: [], error: null };

  // Get organization names
  const organizationIds = (subUsers ?? [])
    .map((su: any) => su.organization_id)
    .filter((v: any) => v != null);

  const { data: organizations, error: orgsError } = organizationIds.length
    ? await supabase
        .from("organizations")
        .select("organization_id, organization_code")
        .in("organization_id", organizationIds)
    : { data: [], error: null };

  // Get position names
  const positionIds = (subUsers ?? [])
    .map((su: any) => su.position_id)
    .filter((v: any) => v != null);

  const { data: positions, error: positionsError } = positionIds.length
    ? await supabase
        .from("positions")
        .select("position_id, title")
        .in("position_id", positionIds)
    : { data: [], error: null };

  // Create maps for quick lookup
  const subUserMap = new Map(
    (subUsers ?? []).map((su: any) => [
      su.sub_user_id,
      {
        name: `${su.first_name} ${su.last_name}`,
        organizationId: su.organization_id,
        positionId: su.position_id,
      },
    ])
  );

  const orgMap = new Map(
    (organizations ?? []).map((org: any) => [
      org.organization_id,
      org.organization_code,
    ])
  );

  const positionMap = new Map(
    (positions ?? []).map((pos: any) => [
      pos.position_id,
      pos.title,
    ])
  );

  // Group assignments by status_id
  const assignmentsByStatus = new Map<number, any[]>();
  (assignments ?? []).forEach((a: any) => {
    const list = assignmentsByStatus.get(a.student_clearance_status_id) || [];
    list.push(a);
    assignmentsByStatus.set(a.student_clearance_status_id, list);
  });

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
  const heldStatusIds = (statuses ?? []).map((s: any) => s.id);
  const { data: heldStudents, error: heldError } = await supabase
    .from("held_students")
    .select("student_clearance_status_id, remarks")
    .in("student_clearance_status_id", heldStatusIds)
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

      // Get sub-user assignments for this status
      const statusAssignments = assignmentsByStatus.get(status.id) || [];
      const subUserAssignments = statusAssignments
        .map((assignment: any) => {
          const subUserData = subUserMap.get(assignment.sub_user_id);
          if (!subUserData) return null;
          const positionTitle = assignment.position_id ? positionMap.get(assignment.position_id) : null;
          return {
            subUserId: assignment.sub_user_id,
            subUserName: subUserData.name,
            positionId: assignment.position_id,
            positionTitle: positionTitle || '',
            approvalOrder: assignment.approval_order,
            approvedAt: assignment.approved_at,
            approvedBy: assignment.approved_by,
            approvalRemarks: assignment.approval_remarks,
          };
        })
        .filter((a: any): a is NonNullable<typeof a> => a !== null)
        .sort((a: any, b: any) => a.approvalOrder - b.approvalOrder);

      // Get sub-user name and organization/position (legacy single assignment)
      const subUserData = status.assigned_sub_user_id ? subUserMap.get(status.assigned_sub_user_id) : null;
      const orgCode = subUserData?.organizationId ? orgMap.get(subUserData.organizationId) : null;
      const positionTitle = subUserData?.positionId ? positionMap.get(subUserData.positionId) : null;

      // Check if there are new assignments in student_sub_user_assignments
      // If so, use the first assignment's data for the single assignment display
      let assignedSubUserId = status.assigned_sub_user_id;
      let subUserApprovedAt = status.sub_user_approved_at;
      let subUserApprovedBy = status.sub_user_approved_by;
      let subUserApprovalRemarks = status.sub_user_approval_remarks;
      let assignedSubUserName = subUserData?.name || null;
      let assignedSubUserOrganization = orgCode || null;
      let assignedSubUserPosition = positionTitle || null;

      // If no legacy assignment but there are new assignments, use the first one
      if (!assignedSubUserId && subUserAssignments && subUserAssignments.length > 0) {
        const firstAssignment = subUserAssignments[0];
        assignedSubUserId = firstAssignment.subUserId;
        subUserApprovedAt = firstAssignment.approvedAt;
        subUserApprovedBy = firstAssignment.approvedBy;
        subUserApprovalRemarks = firstAssignment.approvalRemarks;
        assignedSubUserName = firstAssignment.subUserName;
        // Get organization for the first assignment
        const assignmentSubUserData = subUserMap.get(firstAssignment.subUserId);
        if (assignmentSubUserData?.organizationId) {
          assignedSubUserOrganization = orgMap.get(assignmentSubUserData.organizationId) || null;
        }
        assignedSubUserPosition = firstAssignment.positionTitle || null;
      }

      return {
        id: Number(status.id),
        studentId: String(student.school_id),
        name: `${student.first_name} ${student.last_name}`,
        course: student.course ?? "",
        year: student.year_level ?? "",
        status: holdRemarks ? "hold" : status.status,
        remarks: holdRemarks || status.remarks,
        clearanceType: clearanceStudentData.clearanceType,
        countersignStatus: status.countersign_status,
        countersignedAt: status.countersigned_at,
        countersignRemarks: status.countersign_remarks,
        assignedSubUserId,
        subUserApprovedAt,
        subUserApprovedBy,
        subUserApprovalRemarks,
        assignedSubUserName,
        assignedSubUserOrganization,
        assignedSubUserPosition,
        subUserAssignments: subUserAssignments.length > 0 ? subUserAssignments : undefined,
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
    activeClearance: campusActiveClearances && campusActiveClearances.length > 0 ? {
      id: Number(campusActiveClearances[0].clearance_id),
      schoolYear: campusActiveClearances[0].school_year,
      semester: campusActiveClearances[0].semester,
      campus: campusName,
      status: "Active",
      students: 0,
      cleared: 0,
      clearanceType: campusActiveClearances[0].clearance_type,
      allActiveClearances: campusActiveClearances.map(c => ({
        id: Number(c.clearance_id),
        schoolYear: c.school_year,
        semester: c.semester,
        clearanceType: c.clearance_type,
      })),
    } : null,
    periods: allPeriods,
    canEdit: clearance?.status === "open",
    isRosterPreview: false,
  };
}

/**
 * Fetch evaluations for a countersigner - similar to office evaluations but
 * only shows students who need countersign approval for the offices they're assigned to.
 */
export async function listCountersignerEvaluationsDirect(
  campusName: string,
  officeKey: string,
  userId: string,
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

  // Get the user's ismis_id from users table
  const { data: user, error: userError } = await supabase
    .from("users")
    .select("ismis_id")
    .eq("auth_user_id", userId)
    .maybeSingle();

  if (userError || !user) {
    throw new Error("User not found");
  }

  // Get all offices where this user is assigned as a countersigner
  const { data: countersignerAssignments, error: assignmentsError } = await supabase
    .from("office_countersigners")
    .select("office_id")
    .eq("staff_ismis_id", user.ismis_id);

  if (assignmentsError) {
    throw new Error(`Failed to fetch countersigner assignments: ${assignmentsError.message}`);
  }

  const officeIds = (countersignerAssignments ?? []).map((a: any) => a.office_id);

  if (officeIds.length === 0) {
    // User is not assigned as a countersigner to any office
    return {
      clearance: null,
      students: [],
      activeClearance: null,
      periods: [],
      canEdit: false,
      isRosterPreview: false,
    };
  }

  // Get clearance for the campus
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

  const { data: clearance, error: clearanceError } = await clearanceQuery.limit(1).maybeSingle();

  if (clearanceError && clearanceError.code !== "PGRST116") {
    throw new Error(`Failed to fetch clearance: ${clearanceError.message}`);
  }

  if (!clearance) {
    return {
      clearance: null,
      students: [],
      activeClearance: null,
      periods: [],
      canEdit: false,
      isRosterPreview: false,
    };
  }

  // Get student clearance statuses for the offices this user countersigns
  const { data: statuses, error: statusesError } = await supabase
    .from("student_clearance_statuses")
    .select("*")
    .in("office_id", officeIds);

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

  const { data: studentRows, error: studentsError } = schoolIds.length
    ? await supabase
        .from("students")
        .select("school_id, last_name, first_name, middle_name, college, course, year_level")
        .in("school_id", schoolIds)
    : { data: [], error: null };

  if (studentsError) {
    throw new Error(`Failed to fetch students: ${studentsError.message}`);
  }

  // Get office names for the offices this user countersigns
  const { data: officeRows, error: officesError } = await supabase
    .from("clearance_offices")
    .select("office_id, office_name")
    .in("office_id", officeIds);

  if (officesError) {
    throw new Error(`Failed to fetch offices: ${officesError.message}`);
  }

  const officeMap = new Map((officeRows ?? []).map((o: any) => [o.office_id, o.office_name]));
  const studentMap = new Map((studentRows ?? []).map((s: any) => [String(s.school_id), s]));

  // Build students array with countersign information
  const students = (statuses ?? []).map((s: any) => {
    const sc = studentClearances?.find((sc: any) => sc.student_clearance_id === s.student_clearance_id);
    const student = sc ? studentMap.get(String(sc.school_id)) : null;
    
    return {
      id: s.id,
      studentId: student ? String(student.school_id) : "",
      name: student ? `${student.first_name} ${student.last_name}` : "",
      course: student?.course ?? "",
      year: student?.year_level ?? "",
      status: s.countersign_status || "pending",
      remarks: s.countersign_remarks || "",
      officeName: officeMap.get(s.office_id) || "",
      officeId: s.office_id,
      countersignedAt: s.countersigned_at,
      countersignedBy: s.countersigned_by,
    };
  });

  // Get periods
  const { data: periods, error: periodsError } = await supabase
    .from("clearances")
    .select("clearance_id, school_year, semester, status")
    .eq("campus_id", campusId)
    .order("created_at", { ascending: false });

  if (periodsError) {
    throw new Error(`Failed to fetch periods: ${periodsError.message}`);
  }

  const mappedPeriods = (periods ?? []).map((p: any) => ({
    id: Number(p.clearance_id),
    schoolYear: p.school_year,
    semester: p.semester,
    campus: campusName,
    status: p.status === "open" ? "Active" : "Inactive",
    students: 0,
    cleared: 0,
  }));

  return {
    clearance: clearance ? {
      id: Number(clearance.clearance_id),
      schoolYear: clearance.school_year,
      semester: clearance.semester,
      campus: campusName,
      status: clearance.status === "open" ? "Active" : "Inactive",
      students: 0,
      cleared: 0,
    } : null,
    students,
    activeClearance: null,
    periods: mappedPeriods,
    canEdit: clearance?.status === "open",
    isRosterPreview: false,
  };
}

export async function getStudentClearanceDirect(
  userId: string,
  campusName: string,
  options: { clearanceId?: number; year?: string; clearanceType?: string } = {}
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

  // Get all clearances for the campus (for the settings modal to find any period)
  const allClearancesQuery = supabase
    .from("clearances")
    .select("*")
    .eq("campus_id", campusId)
    .eq("status", "open");

  const { data: allClearances, error: allClearancesError } = await allClearancesQuery;

  if (allClearancesError) {
    throw new Error(`Failed to fetch clearances: ${allClearancesError.message}`);
  }

  console.log("All clearances fetched:", allClearances);
  console.log("All clearances count:", allClearances?.length || 0);

  // If year parameter is provided, filter to that specific period
  // Otherwise, filter to the most recent period for the main clearance data
  let filteredClearances = allClearances;
  if (options.year) {
    // Parse year parameter (format: "2027-2028 - 1")
    const [schoolYear, semester] = options.year.split(' - ');
    if (schoolYear && semester) {
      filteredClearances = allClearances?.filter((c: any) =>
        c.school_year === schoolYear && c.semester === semester
      ) ?? [];
    }
  } else {
    // If no year specified, first check which clearance type the student is enrolled in
    // Then filter to that type's most recent period
    const { data: studentEnrollments, error: enrollmentError } = await supabase
      .from("student_clearances")
      .select("clearance_id")
      .eq("school_id", student.school_id);

    console.log("Student enrollments:", studentEnrollments);
    console.log("Enrollment error:", enrollmentError);

    if (!enrollmentError && studentEnrollments && studentEnrollments.length > 0) {
      // Student is enrolled in at least one clearance
      const enrolledClearanceIds = studentEnrollments.map((sc: any) => sc.clearance_id);
      console.log("Enrolled clearance IDs:", enrolledClearanceIds);

      const { data: enrolledClearances } = await supabase
        .from("clearances")
        .select("school_year, semester, clearance_type, clearance_id")
        .in("clearance_id", enrolledClearanceIds);

      console.log("Enrolled clearances from DB:", enrolledClearances);

      if (enrolledClearances && enrolledClearances.length > 0) {
        // Get the most recent enrolled clearance
        enrolledClearances.sort((a: any, b: any) => {
          const yearA = a.school_year;
          const yearB = b.school_year;
          if (yearA !== yearB) {
            return yearB.localeCompare(yearA);
          }
          const semA = parseInt(a.semester, 10);
          const semB = parseInt(b.semester, 10);
          return semB - semA;
        });

        const latestEnrolled = enrolledClearances[0];
        console.log("Latest enrolled clearance:", latestEnrolled);

        // Filter allClearances to match the latest enrolled period
        filteredClearances = allClearances?.filter((c: any) =>
          c.school_year === latestEnrolled.school_year &&
          c.semester === latestEnrolled.semester
        ) ?? [];
        console.log("Filtered to enrolled period:", filteredClearances);
      } else {
        // Enrolled clearances query returned empty (old clearances were deleted)
        // Fall back to using the most recent open clearance
        console.log("Enrolled clearances query returned empty, using fallback");
        filteredClearances = allClearances;
      }
    } else {
      console.log("Student not enrolled, using all clearances");
      filteredClearances = allClearances;
    }

    // Fallback: if student is not enrolled in any clearance, use the most recent clearance of any type
    if (filteredClearances.length === 0) {
      console.log("Using fallback to most recent clearance");
      const { data: latestClearance } = await supabase
        .from("clearances")
        .select("school_year, semester")
        .eq("campus_id", campusId)
        .order("school_year", { ascending: false })
        .order("semester", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latestClearance) {
        filteredClearances = allClearances?.filter((c: any) =>
          c.school_year === latestClearance.school_year &&
          c.semester === latestClearance.semester
        ) ?? [];
        console.log("Filtered to latest period:", filteredClearances);
      }

      // If still empty, just use all clearances
      if (filteredClearances.length === 0) {
        console.log("Still empty after fallback, using all clearances");
        filteredClearances = allClearances ?? [];
      }
    }
  }

  console.log("Final filteredClearances:", filteredClearances);

  // Find which clearances the student is enrolled in
  let clearance = null;
  let studentClearance = null;
  let studentClearances: any[] = [];
  if (filteredClearances && filteredClearances.length > 0) {
    const clearanceIds = filteredClearances.map((c: any) => c.clearance_id);
    
    console.log("=== DEBUG: Student Clearance Query ===");
    console.log("Student school_id:", student.school_id);
    console.log("Filtered clearances:", filteredClearances.map((c: any) => ({ id: c.clearance_id, type: c.clearance_type, year: c.school_year, sem: c.semester })));
    console.log("Clearance IDs to check:", clearanceIds);
    console.log("Options.year:", options.year);
    
    const { data: fetchedStudentClearances, error: scError } = await supabase
      .from("student_clearances")
      .select("*")
      .eq("school_id", student.school_id)
      .in("clearance_id", clearanceIds);

    if (scError) {
      throw new Error(`Failed to fetch student clearances: ${scError.message}`);
    }

    console.log("Fetched student clearances:", fetchedStudentClearances);
    console.log("Student clearances count:", fetchedStudentClearances?.length || 0);
    console.log("Student is enrolled:", fetchedStudentClearances && fetchedStudentClearances.length > 0);

    // Store all student clearances
    studentClearances = fetchedStudentClearances ?? [];

    // If no student_clearances found, check if student is in roster for any of these clearances
    if (studentClearances.length === 0 && filteredClearances.length > 0) {
      // Get unique school_year and semester combinations from filteredClearances
      const periods = [...new Set(filteredClearances.map((c: any) => `${c.school_year}-${c.semester}`))];
      
      // Check roster for each period
      for (const period of periods) {
        const [schoolYear, semester] = period.split('-');
        const { data: rosterPeriod } = await supabase
          .from("student_roster_periods")
          .select("roster_period_id")
          .eq("school_year", schoolYear)
          .eq("semester", semester)
          .eq("campus", campusId)
          .maybeSingle();

        if (rosterPeriod) {
          const { data: rosterMember } = await supabase
            .from("student_roster_members")
            .select("*")
            .eq("roster_period_id", rosterPeriod.roster_period_id)
            .eq("school_id", student.school_id)
            .maybeSingle();

          if (rosterMember) {
            // Student is in roster for this period, create synthetic student_clearance records
            for (const c of filteredClearances) {
              if (c.school_year === schoolYear && c.semester === semester) {
                studentClearances.push({
                  student_clearance_id: -1, // Synthetic ID
                  clearance_id: c.clearance_id,
                  school_id: student.school_id,
                });
              }
            }
          }
        }
      }
    }

    // Sort student clearances by year (descending), then semester (descending), then creation date (most recent first)
    studentClearances.sort((a: any, b: any) => {
      const clearanceA = filteredClearances?.find((c: any) => c.clearance_id === a.clearance_id);
      const clearanceB = filteredClearances?.find((c: any) => c.clearance_id === b.clearance_id);
      
      if (!clearanceA || !clearanceB) return 0;

      // Compare school year (e.g., "2028-2029")
      const yearA = clearanceA.school_year;
      const yearB = clearanceB.school_year;
      if (yearA !== yearB) {
        return yearB.localeCompare(yearA); // Descending: 2028-2029 comes before 2027-2028
      }

      // Compare semester (e.g., "2" vs "1")
      const semA = parseInt(clearanceA.semester, 10);
      const semB = parseInt(clearanceB.semester, 10);
      if (semA !== semB) {
        return semB - semA; // Descending: Semester 2 comes before Semester 1
      }

      // If same year and semester, use creation date
      const dateA = new Date(clearanceA.created_at || 0);
      const dateB = new Date(clearanceB.created_at || 0);
      return dateB.getTime() - dateA.getTime();
    });

    // If clearanceType is specified, find the matching clearance
    if (options.clearanceType) {
      const matchingClearance = studentClearances.find((sc: any) => {
        const clearance = filteredClearances?.find((c: any) => c.clearance_id === sc.clearance_id);
        return clearance?.clearance_type === options.clearanceType;
      });
      if (matchingClearance) {
        clearance = filteredClearances?.find((c: any) => c.clearance_id === matchingClearance.clearance_id);
        studentClearance = matchingClearance;
      }
    }

    // Otherwise, get the most recent clearance the student is enrolled in
    if (!clearance && studentClearances.length > 0) {
      clearance = filteredClearances.find((c: any) => c.clearance_id === studentClearances[0].clearance_id);
      studentClearance = studentClearances[0];
    }

    // If student is not enrolled in any clearance for this period but clearances exist,
    // use the first clearance so user can see what was created (with empty offices)
    if (!clearance && filteredClearances.length > 0) {
      clearance = filteredClearances[0];
      console.log("Using first clearance as fallback:", clearance);
    }
  }

  console.log("Final clearance selected:", clearance);
  console.log("Student clearances count:", studentClearances.length);
  console.log("filteredClearances length:", filteredClearances?.length || 0);

  if (!clearance) {
    return {
      studentInfo: {
        studentId: String(student.school_id),
        name: `${student.first_name} ${student.last_name}`,
        course: student.course,
        year: student.year_level,
        college: student.college,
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
      allClearances: (allClearances ?? []).map((c: any) => ({
        clearanceId: c.clearance_id,
        schoolYear: c.school_year,
        semester: c.semester,
        clearanceType: c.clearance_type,
      })),
      officesByClearance: {},
    };
  }

  // Get clearance offices for the selected clearance
  // If student is enrolled, get offices for enrolled clearances
  // If student is not enrolled but clearance exists, get offices for that clearance
  let clearanceIdsToFetch = studentClearances.map((sc: any) => sc.clearance_id);
  if (clearanceIdsToFetch.length === 0 && clearance) {
    clearanceIdsToFetch = [clearance.clearance_id];
  }

  console.log("Fetching clearance offices for clearanceIds:", clearanceIdsToFetch);
  console.log("clearanceIdsToFetch is empty:", clearanceIdsToFetch.length === 0);
  
  const { data: allClearanceOffices, error: coError } = await supabase
    .from("clearance_offices")
    .select("*")
    .in("clearance_id", clearanceIdsToFetch);

  if (coError) {
    throw new Error(`Failed to fetch clearance offices: ${coError.message}`);
  }

  console.log("Fetched clearance offices:", allClearanceOffices);

  // Fetch offices table to get organization_id mapping
  const { data: officesData, error: officesError } = await supabase
    .from("offices")
    .select("office_id, office_key, organization_id")
    .eq("campus_id", campusId);

  if (officesError) {
    throw new Error(`Failed to fetch offices: ${officesError.message}`);
  }

  // Create a map of office_key to organization_id
  const officeOrgMap = new Map(
    (officesData ?? []).map((o: any) => [o.office_key, o.organization_id])
  );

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
  for (const co of allClearanceOffices ?? []) {
    const staffUser = (activeStaff ?? []).find((s) => s.office === co.office_key);
    if (staffUser && !co.staff_ismis_id) {
      await supabase
        .from("clearance_offices")
        .update({ staff_ismis_id: staffUser.ismis_id })
        .eq("office_id", co.office_id);
    }
  }

  // Get student clearance statuses for ALL enrolled clearances
  const studentClearanceIds = studentClearances.map((sc: any) => sc.student_clearance_id);
  const { data: allStatuses, error: statusesError } = await supabase
    .from("student_clearance_statuses")
    .select("*")
    .in("student_clearance_id", studentClearanceIds);

  if (statusesError) {
    throw new Error(`Failed to fetch statuses: ${statusesError.message}`);
  }

  // Process offices for each clearance separately
  const officesByClearance: Record<number, any[]> = {};
  const clearanceDataByClearance: Record<number, any> = {};

  // If student is not enrolled, process the selected clearance directly
  if (studentClearances.length === 0 && clearance) {
    console.log("Student not enrolled, processing selected clearance directly");
    const clearanceId = clearance.clearance_id;
    const clearanceOffices = (allClearanceOffices ?? []).filter((co: any) => co.clearance_id === clearanceId);
    console.log("Clearance offices for non-enrolled student:", clearanceOffices);
    
    // Filter dean offices to show only the student's specific college dean
    // Map courses to colleges
    const COLLEGE_COURSE_MAPPING: Record<string, string[]> = {
      "CSM": ["BSCS", "BSHM", "BSES"],
      "CTE": ["BSED-MATH", "BEED", "BTLED-HE"],
    };
    
    // Determine student's college based on course
    let studentCollege: string | null = null;
    for (const [college, courses] of Object.entries(COLLEGE_COURSE_MAPPING)) {
      if (courses.includes(student.course)) {
        studentCollege = college;
        break;
      }
    }
    
    console.log(`Student course: ${student.course}, mapped college: ${studentCollege}`);
    
    // Filter offices: if office is dean, only include if it matches student's college
    const filteredOffices = clearanceOffices.filter((co: any) => {
      if (co.office_key === "dean") {
        // For dean offices, check if college matches student's college
        if (!studentCollege) {
          // If we can't determine the student's college, include all deans (fallback)
          console.log(`Could not determine student's college, including all deans`);
          return true;
        }
        // Map college names to college_ids based on the data
        // From logs: CSM = college_id 3, CTE = college_id 4
        const collegeIdMap: Record<string, number> = {
          "CSM": 3,
          "CTE": 4,
        };
        const expectedCollegeId = collegeIdMap[studentCollege];
        if (expectedCollegeId && co.college_id === expectedCollegeId) {
          console.log(`Including dean for college ${studentCollege} (college_id ${co.college_id})`);
          return true;
        }
        console.log(`Excluding dean for college_id ${co.college_id} (student's college: ${studentCollege})`);
        return false;
      }
      return true;
    }).sort(
      (a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
    );

    // No statuses since student is not enrolled
    const offices = filteredOffices.map((co: any) => ({
      id: co.office_id,
      name: co.office_name,
      status: "Not Cleared",
      remarks: "",
      clearedDate: null,
      headName: co.head_name,
      countersignStatus: undefined as "pending" | "countersigned" | "not_cleared" | undefined,
      countersignedAt: null,
      countersignRemarks: null,
      clearanceType: clearance.clearance_type,
    }));

    console.log("Offices for non-enrolled student:", offices);

    officesByClearance[clearanceId] = offices;
    clearanceDataByClearance[clearanceId] = {
      schoolYear: clearance.school_year,
      semester: clearance.semester,
      clearanceType: clearance.clearance_type,
      totalOffices: offices.length,
      cleared: 0,
      pending: 0,
      notCleared: offices.length,
    };
  }

  // Process enrolled clearances
  for (const sc of studentClearances) {
    const clearanceId = sc.clearance_id;
    const clearanceInfo = filteredClearances?.find((c: any) => c.clearance_id === clearanceId);
    
    if (!clearanceInfo) continue;

    // Get offices for this clearance
    const clearanceOffices = (allClearanceOffices ?? []).filter((co: any) => co.clearance_id === clearanceId);
    
    // Filter dean offices to show only the student's specific college dean
    // Map courses to colleges
    const COLLEGE_COURSE_MAPPING: Record<string, string[]> = {
      "CSM": ["BSCS", "BSHM", "BSES"],
      "CTE": ["BSED-MATH", "BEED", "BTLED-HE"],
    };
    
    // Determine student's college based on course
    let studentCollege: string | null = null;
    for (const [college, courses] of Object.entries(COLLEGE_COURSE_MAPPING)) {
      if (courses.includes(student.course)) {
        studentCollege = college;
        break;
      }
    }
    
    console.log(`Student course: ${student.course}, mapped college: ${studentCollege}`);
    
    // Filter offices: if office is dean, only include if it matches student's college
    const filteredOffices = clearanceOffices.filter((co: any) => {
      if (co.office_key === "dean") {
        // For dean offices, check if college matches student's college
        if (!studentCollege) {
          // If we can't determine the student's college, include all deans (fallback)
          console.log(`Could not determine student's college, including all deans`);
          return true;
        }
        // Map college names to college_ids based on the data
        // From logs: CSM = college_id 3, CTE = college_id 4
        const collegeIdMap: Record<string, number> = {
          "CSM": 3,
          "CTE": 4,
        };
        const expectedCollegeId = collegeIdMap[studentCollege];
        if (expectedCollegeId && co.college_id === expectedCollegeId) {
          console.log(`Including dean for college ${studentCollege} (college_id ${co.college_id})`);
          return true;
        }
        console.log(`Excluding dean for college_id ${co.college_id} (student's college: ${studentCollege})`);
        return false;
      }
      return true;
    }).sort(
      (a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
    );

    // Get statuses for this student clearance
    const statuses = (allStatuses ?? []).filter((s: any) => s.student_clearance_id === sc.student_clearance_id);

    // Get sub-user assignments for these statuses
    const statusIds = statuses.map((s: any) => s.id);
    const { data: subUserAssignments } = await supabase
      .from("student_sub_user_assignments")
      .select(`
        assignment_id,
        student_clearance_status_id,
        sub_user_id,
        position_id,
        approved_at,
        approval_remarks,
        office_sub_users!inner (
          sub_user_id,
          first_name,
          last_name,
          middle_name,
          organization_id
        ),
        positions!inner (
          position_id,
          title
        ),
        organizations!inner (
          organization_id,
          title
        )
      `)
      .in("student_clearance_status_id", statusIds);

    // Create a map of status_id to assignments
    const assignmentsByStatusId = new Map<number, any[]>();
    (subUserAssignments ?? []).forEach((assignment: any) => {
      const statusId = assignment.student_clearance_status_id;
      if (!assignmentsByStatusId.has(statusId)) {
        assignmentsByStatusId.set(statusId, []);
      }
      assignmentsByStatusId.get(statusId)!.push(assignment);
    });

    // Get all countersigners for these offices in a single query
    const officeIds = filteredOffices.map((co: any) => co.office_id);
    const { data: allCountersigners } = await supabase
      .from("office_countersigners")
      .select("office_id")
      .in("office_id", officeIds);
    
    const officesWithCountersigners = new Set(
      (allCountersigners ?? []).map((c: any) => c.office_id)
    );

    const offices = filteredOffices
      .map((co: any) => {
      const status = statuses.find((s: any) => s.office_id === co.office_id);
      // If no status record exists for this office, default to "Not Cleared"
      // Don't skip it - this ensures all assigned offices are shown
      // Convert database status to display format
      let statusUpper = "Not Cleared";
      if (status?.status) {
        if (status.status === "cleared") {
          statusUpper = "Cleared";
        } else if (status.status === "hold") {
          statusUpper = "Hold";
        } else if (status.status === "not_cleared" || status.status === "pending") {
          statusUpper = "Not Cleared";
        } else {
          statusUpper = status.status.charAt(0).toUpperCase() + status.status.slice(1).replace(/_/g, ' ');
        }
      }
      const clearedDate = statusUpper === "Cleared" ? (status?.cleared_at ?? null) : null;
      
      // Add countersign information - only if office has countersigners assigned
      let countersignStatus: "pending" | "countersigned" | "not_cleared" | undefined = undefined;
      let countersignedAt: string | null = null;
      let countersignRemarks: string | null = null;

      const hasCountersigners = officesWithCountersigners.has(co.office_id);

      // Only include countersign status if office has countersigners
      if (hasCountersigners && status?.countersign_status) {
        countersignStatus = status.countersign_status;
        countersignedAt = status.countersigned_at;
        countersignRemarks = status.countersign_remarks;
      }

      // Add flag information
      let flaggedAt: string | null = null;
      let flaggedRemarks: string | null = null;
      let flaggedByType: string | null = null;
      let flaggerPosition: string | null = null;
      let flaggerOrganization: string | null = null;
      let flaggerName: string | null = null;
      let executiveFlaggedAt: string | null = null;
      let executiveFlaggedRemarks: string | null = null;
      let executiveFlaggerPosition: string | null = null;
      let executiveFlaggerOrganization: string | null = null;
      let executiveFlaggerName: string | null = null;

      if (status?.flagged_at) {
        flaggedAt = status.flagged_at;
        flaggedRemarks = status.flagged_remarks;
        flaggedByType = status.flagged_by_type;
        flaggerPosition = status.flagger_position;
        flaggerOrganization = status.flagger_organization;
        flaggerName = status.flagger_name;
      }

      if (status?.executive_flagged_at) {
        executiveFlaggedAt = status.executive_flagged_at;
        executiveFlaggedRemarks = status.executive_flagged_remarks;
        executiveFlaggerPosition = status.executive_flagger_position;
        executiveFlaggerOrganization = status.executive_flagger_organization;
        executiveFlaggerName = status.executive_flagger_name;
      }

      // Add sub-user assignment information
      const statusAssignments = status?.id ? assignmentsByStatusId.get(status.id) ?? [] : [];
      const subUserAssignments = statusAssignments.map((assignment: any) => ({
        subUserId: assignment.sub_user_id,
        subUserName: `${assignment.office_sub_users.last_name}, ${assignment.office_sub_users.first_name}${assignment.office_sub_users.middle_name ? ` (${assignment.office_sub_users.middle_name})` : ''}`,
        subUserOrganization: assignment.organizations?.title || null,
        positionTitle: assignment.positions?.title || null,
        approvedAt: assignment.approved_at,
        approvalRemarks: assignment.approval_remarks,
      }));

      // Add executive board assignment information
      const executiveBoardAssignedAt = status?.executive_board_assigned_at;
      const executiveBoardApprovedAt = status?.executive_board_approved_at;
      const executiveBoardApprovalRemarks = status?.executive_board_approval_remarks;

      return {
        id: Number(co.office_id),
        name: co.office_name,
        status: statusUpper as "Cleared" | "Pending" | "Not Cleared" | "Hold",
        remarks: status?.remarks ?? "",
        clearedDate,
        headName: co.head_name ?? "",
        countersignStatus,
        countersignedAt,
        countersignRemarks,
        flaggedAt,
        flaggedRemarks,
        flaggedByType,
        flaggerPosition,
        flaggerOrganization,
        flaggerName,
        executiveFlaggedAt,
        executiveFlaggedRemarks,
        executiveFlaggerPosition,
        executiveFlaggerOrganization,
        executiveFlaggerName,
        organizationId: officeOrgMap.get(co.office_key),
        key: co.office_key,
        subUserAssignments,
        executiveBoardAssignedAt,
        executiveBoardApprovedAt,
        executiveBoardApprovalRemarks,
        clearanceType: clearanceInfo.clearance_type,
      };
    });

    const cleared = offices.filter((o: any) => o.status === "Cleared").length;
    const pending = offices.filter((o: any) => o.status === "Hold").length;
    const notCleared = offices.filter((o: any) => o.status === "Not Cleared").length;

    officesByClearance[clearanceId] = offices;
    const clearanceData = {
      schoolYear: clearanceInfo.school_year,
      semester: clearanceInfo.semester,
      totalOffices: offices.length,
      cleared,
      pending,
      notCleared,
      clearanceType: clearanceInfo.clearance_type,
    };
    console.log(`Clearance ${clearanceId} data:`, clearanceData);
    clearanceDataByClearance[clearanceId] = clearanceData;
  }

  // Use the selected clearance as the default
  // If student is enrolled, use their first enrolled clearance
  // If student is not enrolled, use the selected clearance
  const defaultClearanceId = studentClearances[0]?.clearance_id || clearance?.clearance_id;
  console.log("defaultClearanceId:", defaultClearanceId);
  console.log("officesByClearance keys:", Object.keys(officesByClearance));
  console.log("clearanceDataByClearance keys:", Object.keys(clearanceDataByClearance));

  const offices = officesByClearance[defaultClearanceId] || [];
  let clearanceData = clearanceDataByClearance[defaultClearanceId];
  
  // If no clearanceData found (student not enrolled), use the selected clearance's info
  if (!clearanceData && clearance) {
    clearanceData = {
      schoolYear: clearance.school_year,
      semester: clearance.semester,
      totalOffices: offices.length,
      cleared: 0,
      pending: 0,
      notCleared: offices.length,
      clearanceType: clearance.clearance_type,
    };
  }
  
  // Final fallback
  if (!clearanceData) {
    clearanceData = {
      schoolYear: "",
      semester: "",
      totalOffices: 0,
      cleared: 0,
      pending: 0,
      notCleared: 0,
    };
  }

  // Map each office_key to whether this student is already cleared by that
  // office, so requirements can show a "complied" indicator.
  const clearedByOfficeKey = new Map<string, boolean>();
  const defaultClearanceOffices = (allClearanceOffices ?? []).filter((co: any) => co.clearance_id === defaultClearanceId);
  const defaultStatuses = (allStatuses ?? []).filter((s: any) => s.student_clearance_id === studentClearances[0]?.student_clearance_id);
  for (const co of defaultClearanceOffices as any[]) {
    const status = defaultStatuses.find((s: any) => s.office_id === co.office_id);
    clearedByOfficeKey.set(co.office_key, status?.status === "cleared");
  }

  // Requirements broadcast by the offices in this student's clearance.
  const officeKeyList = Array.from(
    new Set(defaultClearanceOffices.map((co: any) => co.office_key))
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
      college: student.college,
    },
    clearanceData,
    offices,
    requirements,
    // Return ALL clearances across all periods (for the settings modal to find any period)
    allClearances: (allClearances ?? []).map((c: any) => ({
      clearanceId: c.clearance_id,
      schoolYear: c.school_year,
      semester: c.semester,
      clearanceType: c.clearance_type,
      unit: student.college,
    })),
    // Return only clearances for the latest period (for student dashboard display)
    latestPeriodClearances: (filteredClearances ?? []).map((c: any) => ({
      clearanceId: c.clearance_id,
      schoolYear: c.school_year,
      semester: c.semester,
      clearanceType: c.clearance_type,
      unit: student.college,
    })),
    // Include office data for each clearance so the UI can switch between them
    officesByClearance,
    clearanceDataByClearance,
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
  { id: number; departmentKey: string; title: string; isActive: boolean; sortOrder: number; collegeId?: number | null }[]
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
    .select("department_id, department_key, title, is_active, sort_order, college_id")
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
    collegeId: d.college_id ? Number(d.college_id) : null,
  }));
}

/** Campus-scoped colleges list (dynamic college management). */
export async function listCollegesDirect(campusName: string): Promise<
  { id: number; collegeKey: string; title: string; isActive: boolean; sortOrder: number }[]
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
    .from("colleges")
    .select("id, college_key, title, is_active, sort_order")
    .eq("campus_id", campusId)
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch colleges: ${error.message}`);
  }

  return (data ?? []).map((c: any) => ({
    id: Number(c.id),
    collegeKey: c.college_key,
    title: c.title,
    isActive: c.is_active,
    sortOrder: c.sort_order ?? 0,
  }));
}

/** Campus-scoped organizations list (dynamic organization management). */
export async function listOrganizationsDirect(campusName: string): Promise<
  { id: number; organizationCode: string; title: string; description: string | null; isActive: boolean; sortOrder: number }[]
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
    .from("organizations")
    .select("organization_id, organization_code, title, description, is_active, sort_order")
    .eq("campus_id", campusId)
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch organizations: ${error.message}`);
  }

  return (data ?? []).map((o: any) => ({
    id: Number(o.organization_id),
    organizationCode: o.organization_code,
    title: o.title,
    description: o.description,
    isActive: o.is_active,
    sortOrder: o.sort_order ?? 0,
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

/** Campus-scoped positions list (dynamic position management). */
export async function listPositionsDirect(campusName: string): Promise<
  { id: number; positionKey: string; title: string; isActive: boolean; sortOrder: number }[]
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
    .from("positions")
    .select("position_id, position_key, title, is_active, sort_order")
    .eq("campus_id", campusId)
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch positions: ${error.message}`);
  }

  return (data ?? []).map((r: any) => ({
    id: Number(r.position_id),
    positionKey: r.position_key,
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

  // Fetch offices, users, and designations separately, then join in JavaScript
  const [officesResult, usersResult, designationsResult] = await Promise.all([
    supabase
      .from("offices")
      .select("office_key, title")
      .eq("campus_id", campusId)
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("users")
      .select("office, first_name, middle_name, last_name, campus_id, designation_id")
      .eq("campus_id", campusId)
      .eq("is_active", true),
    supabase
      .from("designations")
      .select("designation_id, designation_key")
      .eq("is_active", true),
  ]);

  if (officesResult.error) {
    throw new Error(`Failed to fetch offices: ${officesResult.error.message}`);
  }

  if (usersResult.error) {
    throw new Error(`Failed to fetch users: ${usersResult.error.message}`);
  }

  if (designationsResult.error) {
    throw new Error(`Failed to fetch designations: ${designationsResult.error.message}`);
  }

  const offices = officesResult.data ?? [];
  const users = usersResult.data ?? [];
  const designations = designationsResult.data ?? [];

  // Create a map of designation_id to designation_key
  const designationMap = new Map(
    designations.map((d: any) => [d.designation_id, d.designation_key])
  );

  // Create a map of office key to head name
  // Include users with designation 'head' or 'director' as office heads
  const officeToHeadMap = new Map<string, string>();
  users.forEach((u: any) => {
    if (u.office) {
      const designationKey = u.designation_id ? designationMap.get(u.designation_id) : null;
      // Include if role is 'office' OR designation is 'head' or 'director'
      if (u.role === 'office' || designationKey === 'head' || designationKey === 'director') {
        const middleName = u.middle_name ? ` (${u.middle_name})` : "";
        const fullName = `${u.last_name}, ${u.first_name}${middleName}`;
        officeToHeadMap.set(u.office, fullName);
      }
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

  return (templateData.data ?? []).map((t: any) => ({
    officeKey: t.office_key,
    title: t.title_override ?? officeMap.get(t.office_key) ?? "",
    sortOrder: t.sort_order,
  }));
}

/** List saved clearance templates for a campus */
export async function listSavedClearanceTemplatesDirect(
  campusName: string,
  clearanceType?: string
): Promise<SavedTemplate[]> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  let query = supabase
    .from("saved_clearance_templates")
    .select("id, name, clearance_type, created_by, created_at, updated_at")
    .eq("campus_id", campusId)
    .order("updated_at", { ascending: false });

  if (clearanceType) {
    query = query.eq("clearance_type", clearanceType);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to fetch saved templates: ${error.message}`);
  }

  return (data ?? []).map((t: any) => ({
    id: t.id,
    name: t.name,
    clearanceType: t.clearance_type,
    createdBy: t.created_by,
    createdAt: t.created_at,
    updatedAt: t.updated_at,
  }));
}

/** Get saved template with roles */
export async function getSavedTemplateDirect(
  templateId: number
): Promise<{ template: SavedTemplate; roles: ClearanceRoleLine[] }> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const [templateData, rolesData] = await Promise.all([
    supabase
      .from("saved_clearance_templates")
      .select("id, name, clearance_type, created_by, created_at, updated_at")
      .eq("id", templateId)
      .single(),
    supabase
      .from("saved_template_roles")
      .select("office_key, title, head_name, designation_id, sort_order")
      .eq("template_id", templateId)
      .order("sort_order", { ascending: true }),
  ]);

  if (templateData.error) {
    throw new Error(`Failed to fetch saved template: ${templateData.error.message}`);
  }

  if (rolesData.error) {
    throw new Error(`Failed to fetch saved template roles: ${rolesData.error.message}`);
  }

  const template: SavedTemplate = {
    id: templateData.data.id,
    name: templateData.data.name,
    clearanceType: templateData.data.clearance_type,
    createdBy: templateData.data.created_by,
    createdAt: templateData.data.created_at,
    updatedAt: templateData.data.updated_at,
  };

  const roles: ClearanceRoleLine[] = (rolesData.data ?? []).map((r: any) => ({
    officeKey: r.office_key,
    title: r.title,
    headName: r.head_name || "",
    designationId: r.designation_id || undefined,
  }));

  return { template, roles };
}

/** Save a new clearance template */
export async function saveClearanceTemplateDirect(
  campusName: string,
  name: string,
  clearanceType: string,
  roles: ClearanceRoleLine[],
  createdBy: string
): Promise<number> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusName];
  if (!campusId) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  // Insert template
  const { data: templateData, error: templateError } = await supabase
    .from("saved_clearance_templates")
    .insert({
      campus_id: campusId,
      name,
      clearance_type: clearanceType,
      created_by: createdBy,
    })
    .select("id")
    .single();

  if (templateError) {
    throw new Error(`Failed to save template: ${templateError.message}`);
  }

  const templateId = templateData.id;

  // Insert roles
  const rolesToInsert = roles.map((role, index) => ({
    template_id: templateId,
    office_key: role.officeKey,
    title: role.title,
    head_name: role.headName || null,
    designation_id: role.designationId || null,
    sort_order: index,
  }));

  const { error: rolesError } = await supabase
    .from("saved_template_roles")
    .insert(rolesToInsert);

  if (rolesError) {
    throw new Error(`Failed to save template roles: ${rolesError.message}`);
  }

  return templateId;
}

/** Delete a saved clearance template */
export async function deleteSavedTemplateDirect(
  templateId: number
): Promise<void> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const { error } = await supabase
    .from("saved_clearance_templates")
    .delete()
    .eq("id", templateId);

  if (error) {
    throw new Error(`Failed to delete template: ${error.message}`);
  }
}

/** Get course-organization mappings for a campus */
export async function getCourseOrganizationMappingsDirect(
  campusId: number
): Promise<Array<{ course: string; organizationCode: string }>> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const { data: mappings, error } = await supabase
    .from("course_organization_mappings")
    .select("course, organizations(organization_code)")
    .eq("campus_id", campusId)
    .eq("is_active", true);

  if (error) {
    throw new Error(`Failed to fetch course-organization mappings: ${error.message}`);
  }

  return (mappings || []).map((m: any) => ({
    course: m.course,
    organizationCode: m.organizations?.organization_code || "",
  }));
}
