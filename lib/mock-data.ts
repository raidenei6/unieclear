import type {
  AdminDashboardStats,
  AdminUser,
  ClearanceCycle,
  EvaluationStudent,
  MonitoringStudent,
  StudentClearanceData,
} from "@/types/eclearance";

export const mockStudentClearance: StudentClearanceData = {
  studentInfo: {
    studentId: "179513",
    name: "Juan Dela Cruz",
    course: "BSIT",
    year: "4th Year",
  },
  clearanceData: {
    schoolYear: "2024-2025",
    semester: "1",
    totalOffices: 8,
    cleared: 5,
    pending: 2,
    notCleared: 1,
  },
  offices: [
    { id: 1, name: "Library", status: "Cleared", remarks: "", clearedDate: "2024-05-15" },
    { id: 2, name: "Registrar", status: "Cleared", remarks: "", clearedDate: "2024-05-14" },
    { id: 3, name: "Accounting", status: "Cleared", remarks: "", clearedDate: "2024-05-16" },
    { id: 4, name: "Guidance Office", status: "Pending", remarks: "", clearedDate: null },
    { id: 5, name: "Dean Office", status: "Cleared", remarks: "", clearedDate: "2024-05-17" },
    {
      id: 6,
      name: "Property Custodian",
      status: "Not Cleared",
      remarks: "Unreturned equipment",
      clearedDate: null,
    },
    { id: 7, name: "Student Affairs", status: "Cleared", remarks: "", clearedDate: "2024-05-18" },
    { id: 8, name: "Cashier", status: "Pending", remarks: "", clearedDate: null },
  ],
  requirements: [],
};

export const mockAdminStats: AdminDashboardStats = [
  { label: "Total Users", value: "245", color: "bg-primary" },
  { label: "Students", value: "180", color: "bg-secondary" },
  { label: "Offices", value: "15", color: "bg-success" },
  { label: "Campuses", value: "3", color: "bg-pending" },
];

export const mockAdminUsers: AdminUser[] = [
  { id: 1, name: "Juan Dela Cruz", email: "juan@bisu.edu.ph", role: "Student", roles: ["Student"], campus: "BISU Main", status: "Active" },
  { id: 2, name: "Maria Santos", email: "maria@bisu.edu.ph", role: "Office Staff", roles: ["Office Staff"], campus: "BISU Clarin", status: "Active" },
  { id: 3, name: "Pedro Garcia", email: "pedro@bisu.edu.ph", role: "Registrar", roles: ["Registrar"], campus: "BISU Main", status: "Active" },
  { id: 4, name: "Ana Lopez", email: "ana@bisu.edu.ph", role: "Student", roles: ["Student"], campus: "BISU Balilihan", status: "Inactive" },
  { id: 5, name: "Carlos Reyes", email: "carlos@bisu.edu.ph", role: "Office Staff", roles: ["Office Staff"], campus: "BISU Main", status: "Active" },
];

export const mockClearanceCycles: ClearanceCycle[] = [
  { id: 1, schoolYear: "2024-2025", semester: "1", campus: "BISU Main", status: "Active", students: 120, cleared: 85 },
  { id: 2, schoolYear: "2024-2025", semester: "1", campus: "BISU Clarin", status: "Active", students: 80, cleared: 60 },
  { id: 3, schoolYear: "2023-2024", semester: "2", campus: "BISU Main", status: "Inactive", students: 150, cleared: 150 },
];

export const mockEvaluationStudents: EvaluationStudent[] = [
  { id: 1, studentId: "179513", name: "Juan Dela Cruz", course: "BSIT", year: "4th Year", status: "Pending" },
  { id: 2, studentId: "179514", name: "Maria Santos", course: "BSCS", year: "3rd Year", status: "Cleared" },
  { id: 3, studentId: "179515", name: "Pedro Garcia", course: "BSIT", year: "4th Year", status: "Not Cleared" },
  { id: 4, studentId: "179516", name: "Ana Lopez", course: "BSIS", year: "2nd Year", status: "Pending" },
];

export const mockMonitoringStudents: MonitoringStudent[] = [
  { id: 1, studentId: "179513", name: "Juan Dela Cruz", course: "BSIT", year: "4th Year", campus: "BISU Main", clearanceId: 1, schoolYear: "2024-2025", semester: "2nd", totalOffices: 8, cleared: 5, pending: 2, notCleared: 1, officeStatuses: [] },
  { id: 2, studentId: "179514", name: "Maria Santos", course: "BSCS", year: "3rd Year", campus: "BISU Clarin", clearanceId: 1, schoolYear: "2024-2025", semester: "2nd", totalOffices: 8, cleared: 8, pending: 0, notCleared: 0, officeStatuses: [] },
  { id: 3, studentId: "179515", name: "Pedro Garcia", course: "BSIT", year: "4th Year", campus: "BISU Main", clearanceId: 1, schoolYear: "2024-2025", semester: "2nd", totalOffices: 8, cleared: 3, pending: 4, notCleared: 1, officeStatuses: [] },
  { id: 4, studentId: "179516", name: "Ana Lopez", course: "BSIS", year: "2nd Year", campus: "BISU Balilihan", clearanceId: 1, schoolYear: "2024-2025", semester: "2nd", totalOffices: 8, cleared: 6, pending: 2, notCleared: 0, officeStatuses: [] },
];
