import { registerDevUser, type DevAccount } from "@/lib/dev-user-registry";
import { getOfficeLabel, ROLES, type Role } from "@/lib/constants";
import type { AdminDashboardStats, AdminUser, CreateUserInput } from "@/types/eclearance";

function roleDisplayLabel(role: Role, office?: string): string {
  if (role === ROLES.STUDENT) return "Student";
  if (role === ROLES.OFFICE) {
    const officeName = getOfficeLabel(office);
    return officeName ? `Office Staff — ${officeName}` : "Office Staff";
  }
  if (role === ROLES.REGISTRAR) return "Registrar";
  if (role === ROLES.ADMIN) return "Super Admin";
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

/** Super admins use fixed credentials and are not managed in this list. */
function isSuperAdminUser(user: AdminUser): boolean {
  return roleFilterKey(user.role) === "admin";
}

function manageableUsers(): AdminUser[] {
  return users.filter((u) => !isSuperAdminUser(u));
}

const users: AdminUser[] = [
  {
    id: 1,
    name: "Juan Dela Cruz",
    email: "juan@bisu.edu.ph",
    role: "Student",
    campus: "BISU Main",
    status: "Active",
    studentId: "2021-00123",
    course: "BSIT",
    year: "4th Year",
  },
  {
    id: 2,
    name: "Maria Santos",
    email: "maria@bisu.edu.ph",
    role: "Office Staff — Library",
    campus: "BISU Clarin",
    status: "Active",
    office: "library",
  },
  {
    id: 3,
    name: "Pedro Garcia",
    email: "pedro@bisu.edu.ph",
    role: "Registrar",
    campus: "BISU Main",
    status: "Active",
  },
  {
    id: 4,
    name: "Ana Lopez",
    email: "ana@bisu.edu.ph",
    role: "Student",
    campus: "BISU Balilihan",
    status: "Inactive",
    studentId: "2021-01234",
    course: "BSIS",
    year: "2nd Year",
  },
  {
    id: 5,
    name: "Carlos Reyes",
    email: "carlos@bisu.edu.ph",
    role: "Office Staff — Faculty",
    campus: "BISU Main",
    status: "Active",
    office: "faculty",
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

export function listAdminUsers(filters: AdminUserFilters = {}): AdminUser[] {
  let result = manageableUsers();

  const q = filters.q?.trim().toLowerCase();
  if (q) {
    result = result.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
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
        u.email.toLowerCase().includes(q) ||
        u.studentId?.toLowerCase().includes(q)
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

export function listStudents(filters: StudentFilters = {}): AdminUser[] {
  let result = manageableUsers().filter(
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

export function listOfficeStaff(filters: OfficeStaffFilters = {}): AdminUser[] {
  let result = manageableUsers().filter(
    (u) => roleFilterKey(u.role) === "office"
  );

  result = applyCommonFilters(result, filters);

  if (filters.office && filters.office !== "all") {
    result = result.filter((u) => u.office === filters.office);
  }

  return result;
}

export function createAdminUser(input: CreateUserInput): AdminUser {
  const role = input.role as Role;
  const existing = users.find(
    (u) => u.email.toLowerCase() === input.email.toLowerCase()
  );
  if (existing) {
    throw new Error("A user with this email already exists.");
  }

  const user: AdminUser = {
    id: getNextId(),
    name: input.name,
    email: input.email,
    role: roleDisplayLabel(role, input.office),
    campus: input.campus,
    status: "Active",
    office: role === ROLES.OFFICE ? input.office : undefined,
    studentId: role === ROLES.STUDENT ? input.studentId : undefined,
    course: role === ROLES.STUDENT ? input.course : undefined,
    year: role === ROLES.STUDENT ? input.year : undefined,
  };

  users.unshift(user);

  const devAccount: DevAccount = {
    email: input.email,
    password: input.password,
    role,
    campus: input.campus,
    name: input.name,
    office: role === ROLES.OFFICE ? input.office : undefined,
  };
  registerDevUser(devAccount);

  return user;
}

export function getAdminDashboardStats(): AdminDashboardStats {
  const manageable = manageableUsers();
  const students = manageable.filter((u) => roleFilterKey(u.role) === "student").length;
  const offices = manageable.filter((u) => roleFilterKey(u.role) === "office").length;
  const campuses = new Set(manageable.map((u) => u.campus)).size;

  return [
    { label: "Total Users", value: String(manageable.length), color: "bg-primary" },
    { label: "Students", value: String(students), color: "bg-secondary" },
    { label: "Office Staff", value: String(offices), color: "bg-success" },
    { label: "Campuses", value: String(campuses), color: "bg-pending" },
  ];
}
