import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { CAMPUS_ID_BY_NAME, CAMPUS_NAME_BY_ID, ROLES, getOfficeLabel } from "@/lib/constants";
import type { AdminDashboardStats, AdminUser, StudentRosterEntry, CampusAdmin } from "@/types/eclearance";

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
    .from("staff_users")
    .select("ismis_id, role")
    .eq("campus_id", campusId)
    .eq("status", "active");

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

  // Fetch students with auth_user_id
  let studentQuery = supabase
    .from("students")
    .select("school_id, last_name, first_name, college, course, year_level, status, campus_id, auth_user_id")
    .eq("status", "active")
    .not("auth_user_id", "is", null);

  if (campusId) {
    studentQuery = studentQuery.eq("campus_id", campusId);
  }

  const { data: students } = await studentQuery;

  // Fetch staff users (show all, not just those with auth_user_id)
  let staffQuery = supabase
    .from("staff_users")
    .select("ismis_id, first_name, last_name, role, office, status, campus_id, auth_user_id")
    .eq("status", "active");

  if (campusId) {
    staffQuery = staffQuery.eq("campus_id", campusId);
  }

  const { data: staffUsers } = await staffQuery;

  // Fetch campus names for mapping
  const { data: campuses } = await supabase.from("campuses").select("id, name");
  const campusMap = new Map((campuses ?? []).map((c) => [c.id, c.name]));

  const users: AdminUser[] = [];

  // Convert students to AdminUser
  if (students) {
    students.forEach((student) => {
      users.push({
        id: Number(student.school_id),
        name: `${student.first_name} ${student.last_name}`,
        role: "Student",
        campus: campusMap.get(student.campus_id) ?? "Unknown",
        status: student.status === "active" ? "Active" : "Inactive",
        studentId: String(student.school_id),
        college: student.college,
        course: student.course,
        year: student.year_level,
      });
    });
  }

  // Convert staff users to AdminUser
  if (staffUsers) {
    staffUsers.forEach((staff) => {
      const role = staff.role === "office"
        ? `Office Staff — ${getOfficeLabel(staff.office) || staff.office}`
        : "Registrar";
      users.push({
        id: Number(staff.ismis_id),
        name: `${staff.first_name} ${staff.last_name}`,
        role,
        campus: campusMap.get(staff.campus_id) ?? "Unknown",
        status: staff.status === "active" ? "Active" : "Inactive",
        ismisId: String(staff.ismis_id),
        office: staff.role === "office" ? staff.office : undefined,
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
    result = result.filter((u) => u.role.toLowerCase().includes(roleLower));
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
  return users.filter((u) => u.role.toLowerCase().includes("office"));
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
    };
  });
}

export async function listRosterStudentsDirect(
  campusName: string,
  filters: { q?: string; course?: string; year?: string } = {}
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
    .select("school_id, last_name, first_name, middle_name, sex, dob, college, course, year_level, address, status, auth_user_id")
    .eq("campus_id", campusId)
    .eq("status", "active")
    .order("last_name", { ascending: true })
    .order("first_name", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch roster: ${error.message}`);
  }

  let result = (students ?? []).map((student) => ({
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
  }));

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
  const supabase = await createClient();
  if (!supabase) {
    throw new Error("Supabase client is not configured.");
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
    .from("staff_users")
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
  const supabase = await createClient();
  if (!supabase) {
    throw new Error("Supabase client is not configured.");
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

export async function listOfficeEvaluationsDirect(
  campusName: string,
  officeKey: string,
  options: { schoolYear?: string; semester?: string } = {}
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

  // Get active clearance for the campus
  let clearanceQuery = supabase
    .from("clearances")
    .select("*")
    .eq("campus_id", campusId)
    .eq("status", "open");

  if (options.schoolYear) {
    clearanceQuery = clearanceQuery.eq("school_year", options.schoolYear);
  }
  if (options.semester) {
    clearanceQuery = clearanceQuery.eq("semester", options.semester);
  }

  const { data: clearance, error: clearanceError } = await clearanceQuery.maybeSingle();

  if (clearanceError) {
    throw new Error(`Failed to fetch clearance: ${clearanceError.message}`);
  }

  if (!clearance) {
    return {
      clearance: null,
      students: [],
      activeClearance: null,
      periods: mappedPeriods,
      canEdit: false,
      isRosterPreview: false,
    };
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
    return {
      clearance: null,
      students: [],
      activeClearance: null,
      periods: mappedPeriods,
      canEdit: false,
      isRosterPreview: false,
    };
  }

  // Get student clearance statuses for this office
  const { data: statuses, error: statusesError } = await supabase
    .from("student_clearance_statuses")
    .select(`
      *,
      student_clearances (
        school_id,
        students (
          school_id,
          last_name,
          first_name,
          middle_name,
          college,
          course,
          year_level
        )
      )
    `)
    .eq("office_id", office.office_id);

  if (statusesError) {
    throw new Error(`Failed to fetch statuses: ${statusesError.message}`);
  }

  const students = (statuses ?? []).map((status: any) => ({
    id: Number(status.id),
    studentId: String(status.student_clearances.students.school_id),
    name: `${status.student_clearances.students.first_name} ${status.student_clearances.students.last_name}`,
    course: status.student_clearances.students.course,
    year: status.student_clearances.students.year_level,
    status: status.status,
    remarks: status.remarks,
  }));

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
    periods: mappedPeriods,
    canEdit: true,
    isRosterPreview: false,
  };
}

export async function getStudentClearanceDirect(userId: string, campusName: string) {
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

  // Get the student from profiles table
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

  const schoolId = profile.login_id;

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

  // Get active clearance for the campus
  const { data: clearance, error: clearanceError } = await supabase
    .from("clearances")
    .select("*")
    .eq("campus_id", campusId)
    .eq("status", "open")
    .maybeSingle();

  if (clearanceError) {
    throw new Error(`Failed to fetch clearance: ${clearanceError.message}`);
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
    };
  }

  // Get student clearance
  const { data: studentClearance, error: scError } = await supabase
    .from("student_clearances")
    .select("*")
    .eq("clearance_id", clearance.clearance_id)
    .eq("school_id", student.school_id)
    .maybeSingle();

  if (scError) {
    throw new Error(`Failed to fetch student clearance: ${scError.message}`);
  }

  // Get clearance offices
  const { data: clearanceOffices, error: coError } = await supabase
    .from("clearance_offices")
    .select("*")
    .eq("clearance_id", clearance.clearance_id);

  if (coError) {
    throw new Error(`Failed to fetch clearance offices: ${coError.message}`);
  }

  // Get student clearance statuses
  const { data: statuses, error: statusesError } = await supabase
    .from("student_clearance_statuses")
    .select("*")
    .eq("student_clearance_id", studentClearance?.student_clearance_id);

  if (statusesError) {
    throw new Error(`Failed to fetch statuses: ${statusesError.message}`);
  }

  const offices = (clearanceOffices ?? []).map((co: any) => {
    const status = (statuses ?? []).find((s: any) => s.office_id === co.office_id);
    const statusUpper = status?.status ? status.status.charAt(0).toUpperCase() + status.status.slice(1) : "Pending";
    return {
      id: Number(co.office_id),
      name: co.office_name,
      status: statusUpper as "Cleared" | "Pending" | "Not Cleared",
      remarks: status?.remarks ?? "",
      clearedDate: status?.updated_at ?? null,
    };
  });

  const cleared = offices.filter((o) => o.status === "Cleared").length;
  const pending = offices.filter((o) => o.status === "Pending").length;
  const notCleared = offices.filter((o) => o.status === "Not Cleared").length;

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
    },
    offices,
  };
}
