"use client";

import { AdminStudentUploadPanel } from "@/components/shared/eclearance/admin-student-upload-panel";
import { AdminStudentsRosterPanel } from "@/components/shared/eclearance/admin-students-roster-panel";
import { AdminMagicLinkPanel } from "@/components/shared/eclearance/admin-magic-link-panel";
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
    <div className="max-w-[1440px] mx-auto p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">Students</h1>
        <p className="text-muted-foreground">
          Upload an Excel file for {assignedCampus}, then create login accounts by School ID only.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <AdminStudentUploadPanel
          totalRoster={rosterStats.total}
          withAccount={rosterStats.withAccount}
          onUploadFile={onUploadFile}
        />
        <AdminMagicLinkPanel />
      </div>

      <AdminStudentsRosterPanel
        initialStudents={initialStudents}
        onClearAll={onClearAll}
      />
    </div>
  );
}
