"use client";

import { AdminStudentUploadPanel } from "@/components/shared/eclearance/admin-student-upload-panel";
import { AdminStudentsRosterPanel } from "@/components/shared/eclearance/admin-students-roster-panel";
import type {
  RosterImportResult,
  StudentRosterEntry,
} from "@/types/eclearance";

interface AdminStudentsViewProps {
  initialStudents: StudentRosterEntry[];
  assignedCampus: string;
  rosterStats: { total: number; withAccount: number };
  onUploadFile: (formData: FormData) => Promise<RosterImportResult>;
  onClearAll: () => Promise<{ removed: number }>;
}

export function AdminStudentsView({
  initialStudents,
  assignedCampus,
  rosterStats,
  onUploadFile,
  onClearAll,
}: AdminStudentsViewProps) {
  return (
    <div className="p-3 sm:p-4 md:p-6 lg:p-8">
      <div className="mb-4 sm:mb-6 md:mb-8">
        <h1 className="font-heading text-base sm:text-lg md:text-xl lg:text-2xl font-semibold mb-1 sm:mb-2">Students</h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Upload an Excel file for {assignedCampus}, then create login accounts by School ID only.
        </p>
      </div>

      <div className="mb-4 sm:mb-6">
        <AdminStudentUploadPanel
          totalRoster={rosterStats.total}
          withAccount={rosterStats.withAccount}
          onUploadFile={onUploadFile}
        />
      </div>

      <AdminStudentsRosterPanel
        initialStudents={initialStudents}
        onClearAll={onClearAll}
      />
    </div>
  );
}
