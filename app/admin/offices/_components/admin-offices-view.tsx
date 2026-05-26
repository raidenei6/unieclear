"use client";

import { AdminOfficesPanel } from "@/components/shared/eclearance/admin-offices-panel";
import type { AdminUser } from "@/types/eclearance";

interface AdminOfficesViewProps {
  initialStaff: AdminUser[];
  assignedCampus: string;
}

export function AdminOfficesView({
  initialStaff,
  assignedCampus,
}: AdminOfficesViewProps) {
  return (
    <div className="max-w-[1440px] mx-auto p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">Offices</h1>
        <p className="text-muted-foreground">
          Office staff at {assignedCampus}
        </p>
      </div>
      <AdminOfficesPanel initialStaff={initialStaff} hideCampus />
    </div>
  );
}
