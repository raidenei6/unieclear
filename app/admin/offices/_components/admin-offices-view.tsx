"use client";

import { AdminOfficesPanel } from "@/components/shared/eclearance/admin-offices-panel";
import type { AdminUser } from "@/types/eclearance";

interface AdminOfficesViewProps {
  initialStaff: AdminUser[];
  assignedCampus: string;
  officeOptions?: Array<{ value: string; label: string }>;
}

export function AdminOfficesView({
  initialStaff,
  assignedCampus,
  officeOptions,
}: AdminOfficesViewProps) {
  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">Offices</h1>
        <p className="text-muted-foreground">
          Office staff at {assignedCampus}
        </p>
      </div>
      <AdminOfficesPanel initialStaff={initialStaff} hideCampus officeOptions={officeOptions} />
    </div>
  );
}
