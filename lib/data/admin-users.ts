import { registerDevUser, type DevAccount } from "@/lib/dev-user-registry";
import { ROLES, type Role, CAMPUS_ID_BY_NAME, CAMPUS_NAME_BY_ID } from "@/lib/constants";
import {
  getRosterStudent,
  markRosterHasAccount,
  clearRosterHasAccount,
  rosterDisplayName,
} from "@/lib/data/student-roster";
import { getAccountLoginId, resolveCreateUserLoginId } from "@/lib/user-account";
import { createAdminClient } from "@/lib/supabase/admin";
import { listOfficesDirect } from "@/lib/supabase/queries";
import type { AdminDashboardStats, AdminUser, CreateUserInput } from "@/types/eclearance";

function roleDisplayLabel(role: Role, office?: string, officeTitleMap?: Map<string, string>): string {
  if (role === ROLES.STUDENT) return "Student";
  if (role === ROLES.OFFICE) {
    const officeName = office ? (officeTitleMap?.get(office) ?? office) : undefined;
    return officeName ? `Office Staff — ${officeName}` : "Office Staff";
  }
  if (role === ROLES.REGISTRAR) return "Registrar";
  if (role === ROLES.ADMIN) return "Admin";
  if (role === ROLES.SDS_ADMIN) return "SDS Admin";
  if (role === ROLES.SAO_ADMIN) return "SAO Admin";
  if (role === ROLES.GUARD) return "Guard";
  if (role === ROLES.ACCREDITATION_ADMIN) return "Accreditation Admin";
  if (role === ROLES.MIS_DIRECTOR) return "MIS Director";
  if (role === ROLES.ALUMNI_DIRECTOR) return "Alumni Director";
  if (role === ROLES.PIO) return "PIO";
  if (role === ROLES.PARAGON) return "Paragon";
  if (role === ROLES.RESEARCH_DIRECTOR) return "Research Director";
  if (role === ROLES.EXTENSION) return "Extension";
  if (role === ROLES.INNOVATION) return "Innovation";
  return role;
}

function roleFilterKey(roleLabel: string): string {
  const lower = roleLabel.toLowerCase();
  if (lower.includes("office")) return "office";
  if (lower.includes("student")) return "student";
  if (lower.includes("registrar")) return "registrar";
  if (lower.includes("admin")) return "admin";
  if (lower.includes("sds")) return "sds_admin";
  if (lower.includes("sao")) return "sao_admin";
  if (lower.includes("guard")) return "guard";
  if (lower.includes("accreditation")) return "accreditation_admin";
  if (lower.includes("mis")) return "mis_director";
  if (lower.includes("alumni")) return "alumni_director";
  if (lower.includes("pio")) return "pio";
  if (lower.includes("paragon")) return "paragon";
  if (lower.includes("research")) return "research_director";
  if (lower.includes("extension")) return "extension";
  if (lower.includes("innovation")) return "innovation";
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
    .select("school_id, last_name, first_name, middle_name, college, course, year_level, status, campus_id, auth_user_id")
    .eq("status", "active")
    .not("auth_user_id", "is", null);

  if (campusId) {
    studentQuery = studentQuery.eq("campus_id", campusId);
  }

  const { data: students } = await studentQuery;

  // Fetch staff users (office, registrar, and new admin roles) with auth_user_id (created accounts only)
  let staffQuery = supabase
    .from("users")
    .select("ismis_id, first_name, middle_name, last_name, role, office, is_active, campus_id, auth_user_id, designation_id")
    .eq("is_active", true)
    .not("auth_user_id", "is", null);

  if (campusId) {
    staffQuery = staffQuery.eq("campus_id", campusId);
  }

  const { data: staffUsers } = await staffQuery;

  // Fetch campus names for mapping
  const { data: campuses } = await supabase.from("campuses").select("id, name");
  const campusMap = new Map((campuses ?? []).map((c) => [c.id, c.name]));

  // Fetch designations for mapping
  const { data: designations } = await supabase.from("designations").select("designation_id, display_name");
  const designationMap = new Map((designations ?? []).map((d) => [d.designation_id, d.display_name]));

  // Fetch offices for title mapping
  const officeTitleMap = new Map<string, string>();
  if (campusId) {
    const campusName = CAMPUS_NAME_BY_ID[campusId];
    if (campusName) {
      const offices = await listOfficesDirect(campusName);
      offices.forEach((o) => officeTitleMap.set(o.officeKey, o.title));
    }
  }

  const users: AdminUser[] = [];

  // Convert students to AdminUser
  if (students) {
    students.forEach((student) => {
      const middleName = student.middle_name ? ` (${student.middle_name})` : "";
      users.push({
        id: Number(student.school_id),
        name: `${student.last_name}, ${student.first_name}${middleName}`,
        role: "Student",
        roles: ["Student"],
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
      const roleLabel = roleDisplayLabel(staff.role as Role, staff.office, officeTitleMap);
      const middleName = staff.middle_name ? ` (${staff.middle_name})` : "";
      users.push({
        id: Number(staff.ismis_id),
        name: `${staff.last_name}, ${staff.first_name}${middleName}`,
        role: roleLabel,
        roles: [roleLabel],
        campus: campusMap.get(staff.campus_id) ?? "Unknown",
        status: staff.is_active ? "Active" : "Inactive",
        ismisId: String(staff.ismis_id),
        office: staff.role === "office" ? staff.office : undefined,
        designation: staff.designation_id ? designationMap.get(staff.designation_id) : undefined,
      });
    });
  }

  // Sort users by lastname ascending
  users.sort((a, b) => a.name.localeCompare(b.name));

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
  } else if (role === ROLES.OFFICE || role === ROLES.REGISTRAR ||
             role === ROLES.SDS_ADMIN || role === ROLES.SAO_ADMIN ||
             role === ROLES.GUARD || role === ROLES.ACCREDITATION_ADMIN ||
             role === ROLES.MIS_DIRECTOR || role === ROLES.ALUMNI_DIRECTOR ||
             role === ROLES.PIO || role === ROLES.PARAGON ||
             role === ROLES.RESEARCH_DIRECTOR || role === ROLES.EXTENSION ||
             role === ROLES.INNOVATION) {
    userId = Number.parseInt(loginId, 10);

    // Check if staff user exists
    const { data: existingStaff, error: checkError } = await supabase
      .from("users")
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

    // Create new Supabase auth user for staff (office/registrar/new roles)
    const email = input.email?.trim() || `${userId}@bisu.local`;
    
    // Build metadata object - only include non-null values to avoid database errors
    const metadata: Record<string, any> = {
      login_id: String(userId),
      role: role,
      campus_id: String(campusId),
      full_name: `${firstName} ${lastName}`,
      ismis_id: String(userId),
    };
    
    // Only add optional fields if they have values
    if (role === ROLES.OFFICE && input.office) {
      metadata.office = input.office;
    }
    if (input.email?.trim()) {
      metadata.email = input.email.trim();
    }
    
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password: input.password,
      email_confirm: true,
      user_metadata: metadata,
    });

    if (authError) {
      const errorMsg = authError.message || JSON.stringify(authError);
      console.error("[admin.users.create] Supabase auth error:", { 
        error: errorMsg,
        metadata,
        role,
        campusId,
        userId 
      });

      if (errorMsg.includes("already been registered") || errorMsg.includes("already registered")) {
        throw new Error(`A user with ISMIS ID ${userId} already exists. Please use a different ISMIS ID or delete the existing user first.`);
      }

      throw new Error(`Failed to create account in Supabase Auth: ${errorMsg}`);
    }

    if (!authData.user) {
      throw new Error("Failed to create auth user: No user returned");
    }

    const authUserId = authData.user.id;

    // Ensure the profile row exists BEFORE inserting into staff_users, whose
    // auth_user_id FK references profiles(id). A DB trigger may also create this
    // profile, but we cannot rely on it (it can be unapplied or raise), so upsert
    // it explicitly here to guarantee the FK target is present.
    const profileData: any = {
      id: authUserId,
      login_id: String(userId),
      role: role,
      campus_id: campusId,
      full_name: `${firstName} ${lastName}`,
    };

    if (role === ROLES.OFFICE && input.office) {
      profileData.office = input.office;
    }
    if (input.email?.trim()) {
      profileData.email = input.email.trim();
    }
    if (input.departmentId) {
      profileData.department_id = input.departmentId;
    }
    if (input.rank?.trim()) {
      profileData.rank = input.rank.trim();
    }
    if (input.designationId) {
      profileData.designation_id = input.designationId;
    }

    const { error: profileError } = await supabase
      .from("profiles")
      .upsert(profileData, { onConflict: "id" });

    if (profileError) {
      // Rollback the auth user so a retry with the same ISMIS ID can succeed.
      await supabase.auth.admin.deleteUser(authUserId);
      console.error("Failed to upsert profile:", profileError);
      throw new Error(`Failed to create user profile: ${profileError.message}`);
    }

    // Prepare staff user data - only include non-null values for optional fields
    const staffUserData: any = {
      ismis_id: userId,
      c_admin_id: cAdminId,
      campus_id: campusId,
      role: role,
      first_name: firstName,
      last_name: lastName,
      status: "active",
      auth_user_id: authUserId,
    };

    // Add optional fields only if they have values
    if (role === ROLES.OFFICE && input.office) {
      staffUserData.office = input.office;
    }
    if (input.email?.trim()) {
      staffUserData.email = input.email.trim();
    }
    if (input.designationId) {
      staffUserData.designation_id = input.designationId;
    }

    // Insert into users table
    const usersTableData = {
      username: `${firstName.toLowerCase().replace(/\s+/g, "")}.${lastName.toLowerCase().replace(/\s+/g, "")}.${userId}`,
      email: email,
      password: input.password, // Password is already stored securely in Supabase Auth
      first_name: firstName,
      middle_name: null,
      last_name: lastName,
      contact_number: null,
      role: role,
      is_active: true,
    };

    const { error: usersTableError } = await supabase.from("users").insert(usersTableData);

    if (usersTableError) {
      console.error("Failed to insert into users table:", usersTableError);
      // Note: We don't rollback here since the main staff user was already created successfully
      // The users table is for reference/legacy compatibility
    }

    // Ensure profile row matches schema (already upserted before the staff
    // insert above, so nothing more to do here).

    displayName = `${firstName} ${lastName}`;
  } else {
    throw new Error(`Invalid role: ${role}`);
  }

  const user: AdminUser = {
    id: userId,
    name: displayName,
    role: roleDisplayLabel(role, input.office),
    roles: [roleDisplayLabel(role, input.office)],
    campus,
    status: "Active",
    office: role === ROLES.OFFICE ? input.office : undefined,
    studentId: role === ROLES.STUDENT ? loginId : undefined,
    ismisId:
      role === ROLES.OFFICE || role === ROLES.REGISTRAR ||
      role === ROLES.SDS_ADMIN || role === ROLES.SAO_ADMIN ||
      role === ROLES.GUARD || role === ROLES.ACCREDITATION_ADMIN ||
      role === ROLES.MIS_DIRECTOR || role === ROLES.ALUMNI_DIRECTOR ||
      role === ROLES.PIO || role === ROLES.PARAGON ||
      role === ROLES.RESEARCH_DIRECTOR || role === ROLES.EXTENSION ||
      role === ROLES.INNOVATION ? loginId : undefined,
    college: role === ROLES.STUDENT ? college : undefined,
    course: role === ROLES.STUDENT ? course : undefined,
    year: role === ROLES.STUDENT ? year : undefined,
    email: role === ROLES.STUDENT ? input.email : input.email || undefined,
  };

  const devAccount: DevAccount = {
    loginId,
    password:
      role === ROLES.STUDENT
        ? input.password ?? "password"
        : input.password,
    email: role === ROLES.STUDENT ? input.email : input.email || undefined,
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
  } else if (roleKey !== "student") {
    // Allow deletion for any non-student role (designation-based roles: director, head, staff, guard, pio, etc.)
    const { data: user } = await supabase
      .from("users")
      .select("auth_user_id, campus_id")
      .eq("ismis_id", userId)
      .maybeSingle();

    if (!user) {
      throw new Error("Staff user not found.");
    }

    // Check campus scope
    if (campusScope) {
      const campusId = CAMPUS_ID_BY_NAME[campusScope];
      if (campusId && user.campus_id !== campusId) {
        throw new Error("You can only delete users from your assigned campus.");
      }
    }

    authUserId = user.auth_user_id;

    // Delete from users table
    const { error: deleteError } = await supabase
      .from("users")
      .delete()
      .eq("ismis_id", userId);

    if (deleteError) {
      throw new Error(`Failed to delete user: ${deleteError.message}`);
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

export async function deleteAllAdminUsers(
  campusScope?: string
): Promise<{ deletedCount: number }> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  let campusId: number | undefined;
  if (campusScope) {
    const { data: campusData, error } = await supabase
      .from("campuses")
      .select("id")
      .eq("name", campusScope)
      .maybeSingle();

    if (error || !campusData) {
      throw new Error(`Campus "${campusScope}" not found.`);
    }
    campusId = campusData.id;
  }

  let deletedCount = 0;

  // Delete all users from the users table first
  let usersTableQuery = supabase
    .from("users")
    .select("user_id, ismis_id, campus_id");

  if (campusId) {
    usersTableQuery = usersTableQuery.eq("campus_id", campusId);
  }

  const { data: usersTableData } = await usersTableQuery;

  if (usersTableData) {
    for (const user of usersTableData) {
      const { error: usersDeleteError } = await supabase
        .from("users")
        .delete()
        .eq("user_id", user.user_id);

      if (!usersDeleteError) {
        deletedCount++;
      } else {
        console.error(`Failed to delete user ${user.user_id} from users table:`, usersDeleteError);
      }
    }
  }

  // Delete all students with auth_user_id
  let studentQuery = supabase
    .from("students")
    .select("school_id, auth_user_id, campus_id")
    .not("auth_user_id", "is", null);

  if (campusId) {
    studentQuery = studentQuery.eq("campus_id", campusId);
  }

  const { data: students } = await studentQuery;

  if (students) {
    for (const student of students) {
      const authUserId = student.auth_user_id;

      // Clear auth_user_id from students
      const { error: updateError } = await supabase
        .from("students")
        .update({ auth_user_id: null })
        .eq("school_id", student.school_id);

      if (!updateError) {
        // Get campus name for roster clearing
        const { data: campusData } = await supabase
          .from("campuses")
          .select("name")
          .eq("id", student.campus_id)
          .maybeSingle();

        if (campusData?.name) {
          clearRosterHasAccount(String(student.school_id), campusData.name);
        }

        // Delete from profiles
        if (authUserId) {
          await supabase.from("profiles").delete().eq("id", authUserId);
          // Delete from Supabase Auth
          await supabase.auth.admin.deleteUser(authUserId);
        }

        deletedCount++;
      }
    }
  }

  // Delete all users with auth_user_id
  let staffQuery = supabase
    .from("users")
    .select("ismis_id, auth_user_id, first_name, last_name, email")
    .not("auth_user_id", "is", null);

  if (campusId) {
    staffQuery = staffQuery.eq("campus_id", campusId);
  }

  const { data: staffUsers } = await staffQuery;

  if (staffUsers) {
    for (const staff of staffUsers) {
      const authUserId = staff.auth_user_id;

      // Delete from users table using ismis_id
      const { error: usersDeleteError } = await supabase
        .from("users")
        .delete()
        .eq("ismis_id", staff.ismis_id);

      if (usersDeleteError) {
        console.error(`Failed to delete from users table for ISMIS ID ${staff.ismis_id}:`, usersDeleteError);
      } else {
        // Delete from profiles
        if (authUserId) {
          const { error: profileError } = await supabase.from("profiles").delete().eq("id", authUserId);
          if (profileError) {
            console.error(`Failed to delete profile for auth user ${authUserId}:`, profileError);
          }
          // Delete from Supabase Auth
          const { error: authError } = await supabase.auth.admin.deleteUser(authUserId);
          if (authError) {
            console.error(`Failed to delete auth user ${authUserId}:`, authError);
          }
        }

        deletedCount++;
      }
    }
  }

  return { deletedCount };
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
