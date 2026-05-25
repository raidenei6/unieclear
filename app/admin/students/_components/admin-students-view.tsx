"use client";

import { AdminStudentsPanel } from "@/components/shared/eclearance/admin-students-panel";
import type { AdminUser } from "@/types/eclearance";

interface AdminStudentsViewProps {
  initialStudents: AdminUser[];
}

export function AdminStudentsView({ initialStudents }: AdminStudentsViewProps) {
  return (
    <div className="max-w-[1440px] mx-auto p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">Students</h1>
        <p className="text-muted-foreground">
          View and filter all registered student accounts
        </p>
      </div>
      <AdminStudentsPanel initialStudents={initialStudents} />
    </div>
  );
}
