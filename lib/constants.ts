export const ROLES = {
  STUDENT: "student",
  OFFICE: "office",
  OFFICE_SUB_USER: "office_sub_user",
  EXECUTIVE_BOARD: "executive_board",
  COUNTERSIGNER: "countersigner",
  REGISTRAR: "registrar",
  ADMIN: "admin",
  SUPER_ADMIN: "super_admin",
  SDS_ADMIN: "sds_admin",
  SAO_ADMIN: "sao_admin",
  GUARD: "guard",
  ACCREDITATION_ADMIN: "accreditation_admin",
  MIS_DIRECTOR: "mis_director",
  ALUMNI_DIRECTOR: "alumni_director",
  PIO: "pio",
  PARAGON: "paragon",
  RESEARCH_DIRECTOR: "research_director",
  EXTENSION: "extension",
  INNOVATION: "innovation",
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_LABELS: Record<Role, string> = {
  student: "Student",
  office: "Office Staff",
  office_sub_user: "Office Sub-User",
  executive_board: "Executive Board",
  countersigner: "Countersigner",
  registrar: "Registrar",
  admin: "Campus Admin",
  super_admin: "Super Admin",
  sds_admin: "SDS Admin",
  sao_admin: "SAO Admin",
  guard: "Guard",
  accreditation_admin: "Accreditation Admin",
  mis_director: "MIS Director",
  alumni_director: "Alumni Director",
  pio: "PIO",
  paragon: "Paragon",
  research_director: "Research Director",
  extension: "Extension",
  innovation: "Innovation",
};

export const ROLE_HOME: Record<Role, string> = {
  student: "/student/dashboard",
  office: "/office/dashboard",
  office_sub_user: "/office-signatory/dashboard",
  executive_board: "/executive-board/dashboard",
  countersigner: "/countersigner/dashboard",
  registrar: "/registrar/dashboard",
  admin: "/admin/dashboard",
  super_admin: "/super-admin/dashboard",
  sds_admin: "/sds-admin/dashboard",
  sao_admin: "/sao-admin/dashboard",
  guard: "/guard/dashboard",
  accreditation_admin: "/accreditation-admin/dashboard",
  mis_director: "/mis-director/dashboard",
  alumni_director: "/alumni-director/dashboard",
  pio: "/pio/dashboard",
  paragon: "/paragon/dashboard",
  research_director: "/research-director/dashboard",
  extension: "/extension/dashboard",
  innovation: "/innovation/dashboard",
};

/** Super Admin oversees all campuses; campus admins are scoped to one campus. */
export const ALL_CAMPUSES_LABEL = "All Campuses";

export const CAMPUSES = [
  { value: "BISU Main", label: "BISU Main Campus" },
  { value: "BISU Clarin", label: "BISU Clarin Campus" },
  { value: "BISU Balilihan", label: "BISU Balilihan Campus" },
] as const;

/** Official student email domain for student registration. */
export const BISU_STUDENT_EMAIL_DOMAIN = "@bisu.edu.ph";

/** Maps app campus labels to `campuses.id` in Supabase (see seed order). */
export const CAMPUS_ID_BY_NAME: Record<string, number> = {
  "BISU Main": 1,
  "BISU Clarin": 2,
  "BISU Balilihan": 3,
};

/** Inverse of `CAMPUS_ID_BY_NAME` for profile / auth metadata lookups. */
export const CAMPUS_NAME_BY_ID: Record<number, string> = {
  1: "BISU Main",
  2: "BISU Clarin",
  3: "BISU Balilihan",
};

export const CLEARANCE_STATUSES = ["Cleared", "Pending", "Not Cleared"] as const;

export const USER_STATUSES = ["Active", "Inactive"] as const;

export const SEMESTERS = ["1", "2", "S"] as const;

/** Default / sample school years for clearance period selectors */
export const SAMPLE_SCHOOL_YEARS = [
  "2025-2026",
  "2024-2025",
  "2023-2024",
] as const;

/** Semester options for clearance period selectors (registrar, office). */
export const SEMESTER_OPTIONS = [
  { value: "1", label: "1" },
  { value: "2", label: "2" },
  { value: "S", label: "S" },
] as const;

export const DEFAULT_SCHOOL_YEAR = "2025-2026";
export const DEFAULT_SEMESTER = "1";

export function normalizeSemester(value: string): string {
  const trimmed = value.trim();
  const byOption = SEMESTER_OPTIONS.find(
    (o) => o.label === trimmed || o.value === trimmed
  );
  if (byOption) return byOption.value;
  if (trimmed === "1st Semester") return "1";
  if (trimmed === "2nd Semester") return "2";
  if (trimmed === "Summer") return "S";
  return trimmed;
}

export const COURSES = [
  { value: "BSIT", label: "BS Information Technology" },
  { value: "BSCS", label: "BS Computer Science" },
  { value: "BSIS", label: "BS Information Systems" },
  { value: "BSBA", label: "BS Business Administration" },
  { value: "BSED", label: "BS Education" },
] as const;

export const YEAR_LEVELS = ["1st Year", "2nd Year", "3rd Year", "4th Year"] as const;

/** Ranks assignable to staff users (Admin → Create User) */
export const RANKS = [
  { value: "lead", label: "Lead" },
  { value: "senior", label: "Senior" },
  { value: "junior", label: "Junior" },
  { value: "staff", label: "Staff" },
] as const;

export type Rank = (typeof RANKS)[number]["value"];

/** Offices assignable to Office Staff users (Admin → Create User) */
export const OFFICE_DEPARTMENTS = [
  { value: "scholarship_and_admission", label: "Scholarship and Admission" },
  { value: "student_discipline", label: "Student Discipline" },
  { value: "student_development_services", label: "Student Development Services" },
  { value: "guidance_and_counseling_services", label: "Guidance and Counseling Services" },
  { value: "health_and_wellness_services", label: "Health and Wellness Services" },
  { value: "sports_development", label: "Sports Development" },
  { value: "culture_and_arts_affair", label: "Culture and Arts Affair" },
  { value: "housing_and_resident_services", label: "Housing and Resident Services" },
  { value: "alumni_relations", label: "Alumni Relations" },
  { value: "student_government", label: "Student Government" },
  { value: "student_organization", label: "Student Organization" },
  { value: "student_publication", label: "Student Publication" },
  { value: "fstlp", label: "FSTLP" },
  { value: "students_with_special_needs_services", label: "Students with Special Needs Services" },
  { value: "library", label: "Library" },
  { value: "librarian", label: "Librarian" },
  { value: "faculty", label: "Faculty" },
  { value: "ssg", label: "SSG" },
  { value: "registrar", label: "Registrar Office" },
  { value: "accounting", label: "Accounting" },
  { value: "guidance", label: "Guidance Office" },
  { value: "dean", label: "Dean Office" },
  { value: "property", label: "Property Custodian" },
  { value: "student_affairs", label: "Student Affairs" },
  { value: "cashier", label: "Cashier" },
  { value: "rei", label: "REI" },
  { value: "director_sas", label: "Director SAS" },
  { value: "gso_adviser", label: "GSO Adviser" },
  { value: "research_coordinator", label: "Research Coordinator" },
  { value: "toga_incharge", label: "Toga In-charge" },
  { value: "alumni", label: "Alumni" },
] as const;

/** Sub-departments for REI office */
export const REI_SUB_DEPARTMENTS = [
  { value: "research", label: "Research" },
  { value: "innovation", label: "Innovation" },
  { value: "extension", label: "Extension" },
] as const;

export function getOfficeLabel(value: string | undefined): string {
  if (!value) return "";
  return (
    OFFICE_DEPARTMENTS.find((o) => o.value === value)?.label ?? value
  );
}

export const DEV_SESSION_COOKIE = "eclearance_dev_session";
