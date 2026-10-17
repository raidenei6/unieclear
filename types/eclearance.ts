import type { Role } from "@/lib/constants";

export type SessionUser = {
  uid: string;
  userId: string;
  /**
   * Primary role — drives the default dashboard the user lands on. For a
   * multi-role user this is the highest-priority routable role they hold.
   */
  role: Role;
  /**
   * Every role the user holds (one-to-many). Always includes `role`. Use this
   * for access checks ("does this user have role X?") rather than `role`, which
   * is only the default landing role.
   */
  roles: Role[];
  campus: string;
  name?: string;
  office?: string;
  email?: string;
  designation?: string;
  /** Magic link session fields for students using magic link authentication */
  magicLinkToken?: string;
  magicLinkExpiresAt?: string;
};

export type OfficeClearanceStatus = {
  id: number;
  name: string;
  status: "Cleared" | "Pending" | "Not Cleared" | "Hold";
  remarks: string;
  clearedDate: string | null;
  headName?: string;
  countersignStatus?: "pending" | "countersigned" | "not_cleared";
  flaggedAt?: string | null;
  flaggedRemarks?: string | null;
  flaggedByType?: string | null;
  flaggerPosition?: string | null;
  flaggerOrganization?: string | null;
  flaggerName?: string | null;
  executiveFlaggedAt?: string | null;
  executiveFlaggedRemarks?: string | null;
  executiveFlaggerPosition?: string | null;
  executiveFlaggerOrganization?: string | null;
  executiveFlaggerName?: string | null;
  signatoryFlaggedAt?: string | null;
  signatoryFlaggedRemarks?: string | null;
  organizationId?: number;
  key?: string;
  subUserAssignments?: Array<{
    subUserId: number;
    subUserName: string;
    subUserOrganization: string | null;
    positionTitle: string | null;
    approvedAt: string | null;
    approvalRemarks: string | null;
  }>;
  executiveBoardAssignedAt?: string | null;
  executiveBoardApprovedAt?: string | null;
  executiveBoardApprovalRemarks?: string | null;
  clearanceType?: string;
};

export type OfficeRequirement = {
  id: number;
  title: string;
  description: string;
  officeKey: string;
  officeName: string;
  createdAt: string | null;
  /** Whether the student has already been cleared by this office (student view only). */
  complied?: boolean;
};

export type StudentClearanceData = {
  studentInfo: {
    studentId: string;
    name: string;
    course: string;
    year: string;
    college?: string;
  };
  clearanceData: {
    schoolYear: string;
    semester: string;
    clearanceType?: ClearanceType;
    totalOffices: number;
    cleared: number;
    pending: number;
    notCleared: number;
  };
  offices: OfficeClearanceStatus[];
  requirements: OfficeRequirement[];
  allClearances?: {
    clearanceId: number;
    schoolYear: string;
    semester: string;
    clearanceType: ClearanceType;
    unit?: string;
  }[];
  latestPeriodClearances?: {
    clearanceId: number;
    schoolYear: string;
    semester: string;
    clearanceType: ClearanceType;
    unit?: string;
  }[];
  officesByClearance?: Record<number, OfficeClearanceStatus[]>;
  clearanceDataByClearance?: Record<number, {
    schoolYear: string;
    semester: string;
    clearanceType?: ClearanceType;
    totalOffices: number;
    cleared: number;
    pending: number;
    notCleared: number;
  }>;
};

export type AdminUser = {
  id: number;
  name: string;
  role: string;
  roles: string[];
  campus: string;
  status: string;
  office?: string;
  officeTitle?: string;
  reiSubDepartment?: string;
  studentId?: string;
  ismisId?: string;
  college?: string;
  course?: string;
  year?: string;
  email?: string;
  postgraduateTitle?: string;
  systemAccess?: string[];
  department?: string;
  rank?: string;
  designation?: string;
  organization?: string;
  position?: string;
  isCountersigner?: boolean;
  collegeId?: number;
};

export type AdminDashboardStats = {
  label: string;
  value: string;
  color: string;
}[];

export type ClearanceCycle = {
  id: number;
  schoolYear: string;
  semester: string;
  campus: string;
  status: string;
  students: number;
  cleared: number;
  approvedOffices?: number;
  totalOffices?: number;
  clearanceType?: ClearanceType;
  roles?: ClearanceRoleLine[];
};

export type EvaluationStudent = {
  id: number;
  studentId: string;
  name: string;
  course: string;
  year: string;
  status: string;
  remarks?: string;
  clearanceType?: string;
  assignedSubUserId?: number | null;
  subUserApprovedAt?: string | null;
  subUserApprovedBy?: string | null;
  subUserApprovalRemarks?: string | null;
  assignedSubUserName?: string | null;
  assignedSubUserOrganization?: string | null;
  assignedSubUserPosition?: string | null;
  subUserAssignments?: Array<{
    subUserId: number;
    subUserName: string;
    positionId: number;
    positionTitle: string;
    approvalOrder: number;
    approvedAt?: string | null;
    approvedBy?: string | null;
    approvalRemarks?: string | null;
  }>;
};

export type ClearanceType = string;

export type ClearanceTypeData = {
  type_id: number;
  type_name: string;
  display_name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

/** A single role/office line on a clearance (editable when creating). */
export type ClearanceRoleLine = {
  officeKey: string; // stable join key for account-linking
  title: string; // displayed title (may differ per type)
  headName?: string; // current head's name (optional; account overrides display)
  designationId?: number; // optional designation ID
};

export type CreateClearanceInput = {
  schoolYear: string;
  semester: string;
  clearanceType: ClearanceType;
  roles: ClearanceRoleLine[];
};

/** Lightweight roster student row shown in the registrar's create-clearance preview. */
export type RosterStudentPreview = {
  schoolId: string;
  name: string;
  course: string;
  year: string;
};

export type UpdateClearanceInput = {
  id: number;
  schoolYear: string;
  semester: string;
};

export type RosterPeriod = {
  id: number;
  schoolYear: string;
  semester: string;
  students: number;
};

export type StudentRosterEntry = {
  schoolId: string;
  lastName: string;
  firstName: string;
  middleName?: string;
  sex: "M" | "F";
  address: string;
  dateOfBirth: string;
  college: string;
  course: string;
  yearLevel: string;
  campus: string;
  hasAccount?: boolean;
  linkSent?: boolean;
  schoolYear?: string;
  semester?: string;
  email?: string;
};

export type RosterImportResult = {
  imported: number;
  updated: number;
  total: number;
};

export type MonitoringStudent = {
  id: number;
  studentId: string;
  name: string;
  course: string;
  year: string;
  campus: string;
  clearanceId: number;
  schoolYear: string;
  semester: string;
  clearanceType?: string;
  totalOffices: number;
  cleared: number;
  pending: number;
  notCleared: number;
  lastUpdated?: string;
  officeStatuses: OfficeStatusDetail[];
};

export type OfficeStatusDetail = {
  officeId: number;
  officeKey: string;
  officeName: string;
  status: "Cleared" | "Pending" | "Not Cleared" | "Hold";
  clearedAt?: string;
  remarks?: string;
  flaggedAt?: string | null;
  flaggedRemarks?: string | null;
  executiveFlaggedAt?: string | null;
  executiveFlaggedRemarks?: string | null;
};

export type CreateUserInput = {
  name?: string;
  firstName?: string;
  lastName?: string;
  /** Required for office/registrar. */
  password?: string;
  /** Email for students (used in self-registration). */
  email?: string;
  role: string;
  roles: string[];
  campus: string;
  studentId?: string;
  ismisId?: string;
  college?: string;
  course?: string;
  year?: string;
  office?: string;
  postgraduateEducationId?: number;
  departmentId?: number;
  rank?: string;
  designationId?: number;
  reiSubDepartment?: string;
};

export type CreateUserResult = {
  message: string;
};

export type CampusAdmin = {
  id: number;
  adminId: string;
  firstName: string;
  lastName: string;
  campus: string;
  status: string;
};

export type CreateCampusAdminInput = {
  adminId: string;
  password: string;
  firstName: string;
  lastName: string;
  campus: string;
};

export type SuperAdminDashboardStats = {
  label: string;
  value: string;
  color: string;
}[];
