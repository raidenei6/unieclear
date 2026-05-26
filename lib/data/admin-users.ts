import { registerDevUser, type DevAccount } from "@/lib/dev-user-registry";
import { getOfficeLabel, ROLES, type Role } from "@/lib/constants";
import {
  getRosterStudent,
  markRosterHasAccount,
  rosterDisplayName,
} from "@/lib/data/student-roster";
import { getAccountLoginId, resolveCreateUserLoginId } from "@/lib/user-account";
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

function scopedUsers(campusScope?: string): AdminUser[] {
  if (!campusScope) return users;
  return users.filter((u) => u.campus === campusScope);
}

const users: AdminUser[] = [
  {
    id: 1,
    name: "Juan Dela Cruz",
    role: "Student",
    campus: "BISU Main",
    status: "Active",
    studentId: "179513",
    college: "CICS",
    course: "BSIT",
    year: "4th Year",
  },
  {
    id: 2,
    name: "Maria Santos",
    role: "Office Staff — Library",
    campus: "BISU Clarin",
    status: "Active",
    office: "library",
    ismisId: "123456",
  },
  {
    id: 3,
    name: "Pedro Garcia",
    role: "Registrar",
    campus: "BISU Main",
    status: "Active",
    ismisId: "234567",
  },
  {
    id: 4,
    name: "Ana Lopez",
    role: "Student",
    campus: "BISU Balilihan",
    status: "Inactive",
    studentId: "179514",
    college: "CICS",
    course: "BSIS",
    year: "2nd Year",
  },
  {
    id: 5,
    name: "Carlos Reyes",
    role: "Office Staff — Faculty",
    campus: "BISU Main",
    status: "Active",
    office: "faculty",
    ismisId: "123457",
  },
];

function getNextId(): number {
  return users.reduce((max, u) => Math.max(max, u.id), 0) + 1;
}

export type AdminUserFilters = {
  q?: string;
  role?: string;
  campus?: string;
  status?: string;
};

export function listAdminUsers(
  filters: AdminUserFilters = {},
  campusScope?: string
): AdminUser[] {
  let result = scopedUsers(campusScope);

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

export function listStudents(
  filters: StudentFilters = {},
  campusScope?: string
): AdminUser[] {
  let result = scopedUsers(campusScope).filter(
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

export function listOfficeStaff(
  filters: OfficeStaffFilters = {},
  campusScope?: string
): AdminUser[] {
  let result = scopedUsers(campusScope).filter(
    (u) => roleFilterKey(u.role) === "office"
  );

  result = applyCommonFilters(result, filters);

  if (filters.office && filters.office !== "all") {
    result = result.filter((u) => u.office === filters.office);
  }

  return result;
}

export function createAdminUser(
  input: CreateUserInput,
  campusScope?: string
): AdminUser {
  const role = input.role as Role;
  const campus = campusScope ?? input.campus;

  if (campusScope && input.campus !== campusScope) {
    throw new Error("Users can only be created for your assigned campus.");
  }

  const loginId = resolveCreateUserLoginId(
    role,
    input.studentId,
    input.ismisId
  );

  const existing = users.find(
    (u) => getAccountLoginId(u).toLowerCase() === loginId.toLowerCase()
  );
  if (existing) {
    throw new Error("A user with this ID already exists.");
  }

  let displayName = input.name?.trim() ?? "";
  let college = input.college;
  let course = input.course;
  let year = input.year;

  if (role === ROLES.STUDENT) {
    const roster = getRosterStudent(loginId, campus);
    if (!roster) {
      throw new Error(
        "School ID not found in uploaded roster. Upload student data first."
      );
    }
    if (roster.hasAccount) {
      throw new Error("This student already has a login account.");
    }
    displayName = rosterDisplayName(roster);
    college = roster.college;
    course = roster.course;
    year = roster.yearLevel;
    markRosterHasAccount(loginId, campus);
  }

  const user: AdminUser = {
    id: getNextId(),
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
  };

  users.unshift(user);

  const devAccount: DevAccount = {
    loginId,
    password: input.password,
    role,
    campus,
    name: displayName,
    office: role === ROLES.OFFICE ? input.office : undefined,
  };
  registerDevUser(devAccount);

  return user;
}

export function getAdminDashboardStats(campusScope?: string): AdminDashboardStats {
  const scoped = scopedUsers(campusScope);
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
