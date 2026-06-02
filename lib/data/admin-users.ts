import { registerDevUser, type DevAccount } from "@/lib/dev-user-registry";
import { getOfficeLabel, ROLES, type Role, CAMPUS_ID_BY_NAME } from "@/lib/constants";
import {
  getRosterStudent,
  markRosterHasAccount,
  clearRosterHasAccount,
  rosterDisplayName,
} from "@/lib/data/student-roster";
import { getAccountLoginId, resolveCreateUserLoginId } from "@/lib/user-account";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AdminDashboardStats, AdminUser, CreateUserInput } from "@/types/eclearance";

function roleDisplayLabel(role: Role, office?: string): string {
  if (role === ROLES.STUDENT) return "Student";
  if (role === ROLES.OFFICE) {
    const officeName = getOfficeLabel(office);
    return officeName ? `Office Staff — ${officeName}` : "Office Staff";
  }
  if (role === ROLES.REGISTRAR) return "Registrar";
  if (role === ROLES.ADMIN) return "Admin";
  return role;
}

function roleFilterKey(roleLabel: string): string {
  const lower = roleLabel.toLowerCase();
  if (lower.includes("student")) return "student";
  if (lower.includes("office")) return "office";
  if (lower.includes("registrar")) return "registrar";
  if (lower.includes("admin")) return "admin";
  return lower;
}

async function fetchAdminUsersFromSupabase(
  campusName?: string
): Promise<AdminUser[]> {
  const supabase = createAdminClient();
  if (!supabase) {
    return [];
  }

  let campusId: number | undefined;
  if (campusName) {
    const { data: campusData, error } = await supabase
      .from("campuses")
      .select("id")
      .eq("name", campusName)
      .maybeSingle();

    if (error || !campusData) {
      return [];
    }
    campusId = campusData.id;
  }

  // Fetch students with auth_user_id (created accounts only)
  let studentQuery = supabase
    .from("students")
    .select("school_id, last_name, first_name, college, course, year_level, status, campus_id, auth_user_id")
    .eq("status", "active")
    .not("auth_user_id", "is", null);

  if (campusId) {
    studentQuery = studentQuery.eq("campus_id", campusId);
  }

  const { data: students } = await studentQuery;

  // Fetch staff users (office and registrar) with auth_user_id (created accounts only)
  let staffQuery = supabase
    .from("staff_users")
    .select("ismis_id, first_name, last_name, role, office, status, campus_id, auth_user_id")
    .eq("status", "active")
    .not("auth_user_id", "is", null);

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
      const role = staff.role === "office" ? "Office" : "Registrar";
      users.push({
        id: Number(staff.ismis_id),
        name: `${staff.first_name} ${staff.last_name}`,
        role:
          staff.role === "office"
            ? `Office Staff — ${getOfficeLabel(staff.office) || staff.office}`
            : role,
        campus: campusMap.get(staff.campus_id) ?? "Unknown",
        status: staff.status === "active" ? "Active" : "Inactive",
        ismisId: String(staff.ismis_id),
        office: staff.role === "office" ? staff.office : undefined,
      });
    });
  }

  return users;
}

function scopedUsers(users: AdminUser[], campusScope?: string): AdminUser[] {
  if (!campusScope) return users;
  return users.filter((u) => u.campus === campusScope);
}

export type AdminUserFilters = {
  q?: string;
  role?: string;
  campus?: string;
  status?: string;
};

export async function listAdminUsers(
  filters: AdminUserFilters = {},
  campusScope?: string
): Promise<AdminUser[]> {
  const users = await fetchAdminUsersFromSupabase(campusScope);
  let result = scopedUsers(users, campusScope);

  const q = filters.q?.trim().toLowerCase();
  if (q) {
    result = result.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        getAccountLoginId(u).toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }

  if (filters.role && filters.role !== "all") {
    result = result.filter((u) => roleFilterKey(u.role) === filters.role);
  }

  if (filters.campus && filters.campus !== "all") {
    result = result.filter((u) => u.campus === filters.campus);
  }

  if (filters.status && filters.status !== "all") {
    result = result.filter(
      (u) => u.status.toLowerCase() === filters.status!.toLowerCase()
    );
  }

  return result;
}

export type StudentFilters = {
  q?: string;
  campus?: string;
  status?: string;
  course?: string;
  year?: string;
};

export type OfficeStaffFilters = {
  q?: string;
  campus?: string;
  status?: string;
  office?: string;
};

function applyCommonFilters<T extends AdminUser>(
  items: T[],
  filters: { q?: string; campus?: string; status?: string }
): T[] {
  let result = items;

  const q = filters.q?.trim().toLowerCase();
  if (q) {
    result = result.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        getAccountLoginId(u).toLowerCase().includes(q)
    );
  }

  if (filters.campus && filters.campus !== "all") {
    result = result.filter((u) => u.campus === filters.campus);
  }

  if (filters.status && filters.status !== "all") {
    result = result.filter(
      (u) => u.status.toLowerCase() === filters.status!.toLowerCase()
    );
  }

  return result;
}

export async function listStudents(
  filters: StudentFilters = {},
  campusScope?: string
): Promise<AdminUser[]> {
  const users = await fetchAdminUsersFromSupabase(campusScope);
  let result = scopedUsers(users, campusScope).filter(
    (u) => roleFilterKey(u.role) === "student"
  );

  result = applyCommonFilters(result, filters);

  if (filters.course && filters.course !== "all") {
    result = result.filter((u) => u.course === filters.course);
  }

  if (filters.year && filters.year !== "all") {
    result = result.filter((u) => u.year === filters.year);
  }

  return result;
}

export async function listOfficeStaff(
  filters: OfficeStaffFilters = {},
  campusScope?: string
): Promise<AdminUser[]> {
  const users = await fetchAdminUsersFromSupabase(campusScope);
  let result = scopedUsers(users, campusScope).filter(
    (u) => roleFilterKey(u.role) === "office"
  );

  result = applyCommonFilters(result, filters);

  if (filters.office && filters.office !== "all") {
    result = result.filter((u) => u.office === filters.office);
  }

  return result;
}

export async function createAdminUser(
  input: CreateUserInput,
  campusScope?: string
): Promise<AdminUser> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const role = input.role as Role;
  const campus = campusScope ?? input.campus;

  if (campusScope && input.campus !== campusScope) {
    throw new Error("Users can only be created for your assigned campus.");
  }

  // Get campus ID
  const { data: campusData, error: campusError } = await supabase
    .from("campuses")
    .select("id")
    .eq("name", campus)
    .maybeSingle();

  if (campusError || !campusData) {
    throw new Error(`Campus "${campus}" not found.`);
  }
  const campusId = campusData.id;

  // Get campus admin ID for the campus
  const { data: adminData, error: adminError } = await supabase
    .from("campus_admins")
    .select("c_admin_id")
    .eq("campus_id", campusId)
    .maybeSingle();

  if (adminError || !adminData) {
    throw new Error(`No campus admin found for "${campus}".`);
  }
  const cAdminId = adminData.c_admin_id;

  const loginId = resolveCreateUserLoginId(
    role,
    input.studentId,
    input.ismisId,
    cAdminId
  );

  let displayName =
    input.name?.trim() ||
    [input.firstName?.trim(), input.lastName?.trim()].filter(Boolean).join(" ");
  let college = input.college;
  let course = input.course;
  let year = input.year;
  let userId: number;

  if (role !== ROLES.STUDENT && !input.password?.trim()) {
    throw new Error("Password is required for this role.");
  }

  if (role === ROLES.STUDENT) {
    if (!input.email?.trim()) {
      throw new Error("BISU email is required for students.");
    }

    userId = Number.parseInt(loginId, 10);

    // Check if student exists and whether it already has an auth account
    const { data: existingStudent, error: checkError } = await supabase
      .from("students")
      .select("school_id, auth_user_id")
      .eq("school_id", userId)
      .maybeSingle();

    if (checkError) {
      throw new Error(checkError.message);
    }

    if (existingStudent?.auth_user_id) {
      throw new Error("A user with this ID already exists.");
    }

    const roster = await getRosterStudent(loginId, campus);
    if (!roster) {
      throw new Error(
        "School ID not found in uploaded roster. Upload student data first."
      );
    }
    // Only check roster hasAccount if the student doesn't exist in DB yet
    // If student exists in DB with null auth_user_id, allow creation (account was deleted)
    if (roster.hasAccount && !existingStudent) {
      throw new Error(
        "This student already has a login account. Students must register their own accounts at /student/register."
      );
    }

    displayName = rosterDisplayName(roster);
    college = roster.college;
    course = roster.course;
    year = roster.yearLevel;

    if (!existingStudent) {
      // Insert student into Supabase if the roster row is not already present
      const { error: insertError } = await supabase.from("students").insert({
        school_id: userId,
        c_admin_id: cAdminId,
        campus_id: campusId,
        last_name: roster.lastName,
        first_name: roster.firstName,
        middle_name: roster.middleName || null,
        sex: roster.sex,
        dob: roster.dateOfBirth,
        college: roster.college,
        course: roster.course,
        year_level: roster.yearLevel,
        address: roster.address,
        status: "active",
      });

      if (insertError) {
        throw new Error(`Failed to create student: ${insertError.message}`);
      }
    }

    markRosterHasAccount(loginId, campus);
  } else {
    userId = Number.parseInt(loginId, 10);

    // Check if staff user exists
    const { data: existingStaff, error: checkError } = await supabase
      .from("staff_users")
      .select("ismis_id")
      .eq("ismis_id", userId)
      .maybeSingle();

    if (checkError) {
      throw new Error(checkError.message);
    }

    if (existingStaff) {
      throw new Error("A user with this ID already exists.");
    }

    const firstName = input.firstName?.trim() || "";
    const lastName = input.lastName?.trim() || "";

    if (!firstName || !lastName) {
      throw new Error("First name and last name are required.");
    }

    // Create new Supabase auth user for staff (office/registrar)
    const email = `${userId}@bisu.local`;
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password: input.password,
      email_confirm: true,
    });

    if (authError) {
      // Log the full error for debugging
      console.error("Supabase auth error:", JSON.stringify(authError));
      
      // Check if the error is because the user already exists
      if (authError.message.includes("already been registered") || authError.message.includes("already registered")) {
        throw new Error(`A user with ISMIS ID ${userId} already exists. Please use a different ISMIS ID or delete the existing user first.`);
      }
      
      // Fallback: if Supabase auth fails, create without auth user (dev account only)
      console.warn("Supabase auth creation failed, creating dev account only:", authError.message);
      
      // Insert staff user into Supabase without auth_user_id
      const { error: insertError } = await supabase.from("staff_users").insert({
        ismis_id: userId,
        c_admin_id: cAdminId,
        campus_id: campusId,
        role: role as "office" | "registrar",
        office: role === ROLES.OFFICE ? input.office : null,
        first_name: firstName,
        last_name: lastName,
        status: "active",
      });

      if (insertError) {
        throw new Error(`Failed to create staff user: ${insertError.message}`);
      }

      displayName = `${firstName} ${lastName}`;
      
      // Register dev account for fallback authentication
      const devAccount: DevAccount = {
        loginId: String(userId),
        password: input.password,
        role,
        campus,
        name: displayName,
        office: role === ROLES.OFFICE ? input.office : undefined,
      };
      console.log("Registering dev account:", devAccount.loginId, devAccount.role);
      registerDevUser(devAccount);
      
      // Construct and return user object
      const fallbackUser: AdminUser = {
        id: userId,
        name: displayName,
        role: roleDisplayLabel(role, input.office),
        campus,
        status: "Active",
        office: role === ROLES.OFFICE ? input.office : undefined,
        ismisId: String(userId),
      };
      return fallbackUser;
    }

    if (!authData.user) {
      throw new Error("Failed to create auth user: No user returned");
    }

    const authUserId = authData.user.id;

    // Insert staff user into Supabase with auth_user_id
    const { error: insertError } = await supabase.from("staff_users").insert({
      ismis_id: userId,
      c_admin_id: cAdminId,
      campus_id: campusId,
      role: role as "office" | "registrar",
      office: role === ROLES.OFFICE ? input.office : null,
      first_name: firstName,
      last_name: lastName,
      status: "active",
      auth_user_id: authUserId,
    });

    if (insertError) {
      // Rollback: delete the auth user if staff user insertion fails
      await supabase.auth.admin.deleteUser(authUserId);
      throw new Error(`Failed to create staff user: ${insertError.message}`);
    }

    // Create profile entry
    const { error: profileError } = await supabase.from("profiles").insert({
      id: authUserId,
      role: role as "office" | "registrar",
      campus_id: campusId,
      name: `${firstName} ${lastName}`,
    });

    if (profileError) {
      console.error("Failed to create profile:", profileError);
    }

    displayName = `${firstName} ${lastName}`;
  }

  const user: AdminUser = {
    id: userId,
    name: displayName,
    role: roleDisplayLabel(role, input.office),
    campus,
    status: "Active",
    office: role === ROLES.OFFICE ? input.office : undefined,
    studentId: role === ROLES.STUDENT ? loginId : undefined,
    ismisId:
      role === ROLES.OFFICE || role === ROLES.REGISTRAR ? loginId : undefined,
    college: role === ROLES.STUDENT ? college : undefined,
    course: role === ROLES.STUDENT ? course : undefined,
    year: role === ROLES.STUDENT ? year : undefined,
    email: role === ROLES.STUDENT ? input.email : undefined,
  };

  const devAccount: DevAccount = {
    loginId,
    password:
      role === ROLES.STUDENT
        ? input.password ?? "password"
        : input.password,
    email: role === ROLES.STUDENT ? input.email : undefined,
    role,
    campus,
    name: displayName,
    office: role === ROLES.OFFICE ? input.office : undefined,
  };
  registerDevUser(devAccount);

  return user;
}

export async function deleteAdminUser(
  userId: number,
  role: string,
  campusScope?: string
): Promise<void> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const roleKey = roleFilterKey(role);

  // Get the auth_user_id before deleting
  let authUserId: string | null = null;
  let campusName: string | undefined;

  if (roleKey === "student") {
    const { data: student } = await supabase
      .from("students")
      .select("auth_user_id, campus_id")
      .eq("school_id", userId)
      .maybeSingle();

    if (!student) {
      throw new Error("Student not found.");
    }

    // Check campus scope
    if (campusScope) {
      const campusId = CAMPUS_ID_BY_NAME[campusScope];
      if (campusId && student.campus_id !== campusId) {
        throw new Error("You can only delete users from your assigned campus.");
      }
    }

    // Get campus name for roster clearing
    const { data: campusData } = await supabase
      .from("campuses")
      .select("name")
      .eq("id", student.campus_id)
      .maybeSingle();
    campusName = campusData?.name;

    authUserId = student.auth_user_id;

    // Only clear auth_user_id, don't delete student data
    const { error: updateError } = await supabase
      .from("students")
      .update({ auth_user_id: null })
      .eq("school_id", userId);

    if (updateError) {
      throw new Error(`Failed to remove student account: ${updateError.message}`);
    }

    // Clear the roster hasAccount flag
    if (campusName) {
      clearRosterHasAccount(String(userId), campusName);
    }
  } else if (roleKey === "office" || roleKey === "registrar") {
    const { data: staff } = await supabase
      .from("staff_users")
      .select("auth_user_id, campus_id")
      .eq("ismis_id", userId)
      .maybeSingle();

    if (!staff) {
      throw new Error("Staff user not found.");
    }

    // Check campus scope
    if (campusScope) {
      const campusId = CAMPUS_ID_BY_NAME[campusScope];
      if (campusId && staff.campus_id !== campusId) {
        throw new Error("You can only delete users from your assigned campus.");
      }
    }

    authUserId = staff.auth_user_id;

    // Delete from staff_users table (staff users don't have roster data)
    const { error: deleteError } = await supabase
      .from("staff_users")
      .delete()
      .eq("ismis_id", userId);

    if (deleteError) {
      throw new Error(`Failed to delete staff user: ${deleteError.message}`);
    }
  } else {
    throw new Error("Invalid user role for deletion.");
  }

  // Delete from profiles table
  if (authUserId) {
    const { error: profileError } = await supabase
      .from("profiles")
      .delete()
      .eq("id", authUserId);

    if (profileError) {
      console.error("Failed to delete profile:", profileError);
    }

    // Delete from Supabase Auth
    const { error: authError } = await supabase.auth.admin.deleteUser(authUserId);

    if (authError) {
      console.error("Failed to delete auth user:", authError);
    }
  }
}

export async function getAdminDashboardStats(
  campusScope?: string
): Promise<AdminDashboardStats> {
  const users = await fetchAdminUsersFromSupabase(campusScope);
  const scoped = scopedUsers(users, campusScope);
  const students = scoped.filter((u) => roleFilterKey(u.role) === "student").length;
  const offices = scoped.filter((u) => roleFilterKey(u.role) === "office").length;
  const registrars = scoped.filter((u) => roleFilterKey(u.role) === "registrar").length;

  return [
    { label: "Total Users", value: String(scoped.length), color: "bg-primary" },
    { label: "Students", value: String(students), color: "bg-secondary" },
    { label: "Office Staff", value: String(offices), color: "bg-success" },
    { label: "Registrars", value: String(registrars), color: "bg-pending" },
  ];
}
