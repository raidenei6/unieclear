export const ROLES = {
  STUDENT: "student",
  OFFICE: "office",
  REGISTRAR: "registrar",
  ADMIN: "admin",
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_LABELS: Record<Role, string> = {
  student: "Student",
  office: "Office Staff",
  registrar: "Registrar",
  admin: "Super Admin",
};

export const ROLE_HOME: Record<Role, string> = {
  student: "/student/dashboard",
  office: "/office/dashboard",
  registrar: "/registrar/dashboard",
  admin: "/admin/dashboard",
};

export const CAMPUSES = [
  { value: "BISU Main", label: "BISU Main Campus" },
  { value: "BISU Clarin", label: "BISU Clarin Campus" },
  { value: "BISU Balilihan", label: "BISU Balilihan Campus" },
] as const;

export const CLEARANCE_STATUSES = ["Cleared", "Pending", "Not Cleared"] as const;

export const USER_STATUSES = ["Active", "Inactive"] as const;

export const SEMESTERS = ["1st Semester", "2nd Semester", "Summer"] as const;

export const COURSES = [
  { value: "BSIT", label: "BS Information Technology" },
  { value: "BSCS", label: "BS Computer Science" },
  { value: "BSIS", label: "BS Information Systems" },
  { value: "BSBA", label: "BS Business Administration" },
  { value: "BSED", label: "BS Education" },
] as const;

export const YEAR_LEVELS = ["1st Year", "2nd Year", "3rd Year", "4th Year"] as const;

/** Offices assignable to Office Staff users (Super Admin → Create User) */
export const OFFICE_DEPARTMENTS = [
  { value: "library", label: "Library" },
  { value: "faculty", label: "Faculty" },
  { value: "ssg", label: "SSG" },
  { value: "registrar", label: "Registrar Office" },
  { value: "accounting", label: "Accounting" },
  { value: "guidance", label: "Guidance Office" },
  { value: "dean", label: "Dean Office" },
  { value: "property", label: "Property Custodian" },
  { value: "student_affairs", label: "Student Affairs" },
  { value: "cashier", label: "Cashier" },
] as const;

export function getOfficeLabel(value: string | undefined): string {
  if (!value) return "";
  return (
    OFFICE_DEPARTMENTS.find((o) => o.value === value)?.label ?? value
  );
}

export const DEV_SESSION_COOKIE = "eclearance_dev_session";
