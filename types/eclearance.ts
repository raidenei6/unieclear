import type { Role } from "@/lib/constants";

export type SessionUser = {
  uid: string;
  email: string;
  role: Role;
  campus: string;
  name?: string;
  office?: string;
};

export type OfficeClearanceStatus = {
  id: number;
  name: string;
  status: "Cleared" | "Pending" | "Not Cleared";
  remarks: string;
  clearedDate: string | null;
};

export type StudentClearanceData = {
  studentInfo: {
    studentId: string;
    name: string;
    course: string;
    year: string;
  };
  clearanceData: {
    schoolYear: string;
    semester: string;
    totalOffices: number;
    cleared: number;
    pending: number;
    notCleared: number;
  };
  offices: OfficeClearanceStatus[];
};

export type AdminUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  campus: string;
  status: string;
  office?: string;
  studentId?: string;
  course?: string;
  year?: string;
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
};

export type EvaluationStudent = {
  id: number;
  studentId: string;
  name: string;
  course: string;
  year: string;
  status: string;
};

export type MonitoringStudent = {
  id: number;
  studentId: string;
  name: string;
  course: string;
  year: string;
  campus: string;
  totalOffices: number;
  cleared: number;
  pending: number;
  notCleared: number;
};

export type CreateUserInput = {
  name: string;
  email: string;
  password: string;
  role: string;
  campus: string;
  studentId?: string;
  course?: string;
  year?: string;
  office?: string;
};
