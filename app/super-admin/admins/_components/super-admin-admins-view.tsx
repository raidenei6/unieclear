"use client";

import { SuperAdminAdminsPanel } from "@/components/shared/eclearance/super-admin-admins-panel";
import type { CampusAdmin, CreateCampusAdminInput } from "@/types/eclearance";

interface SuperAdminAdminsViewProps {
  initialAdmins: CampusAdmin[];
  onCreateAdmin: (data: CreateCampusAdminInput) => Promise<void>;
}

export function SuperAdminAdminsView({
  initialAdmins,
  onCreateAdmin,
}: SuperAdminAdminsViewProps) {
  return (
    <div className="max-w-[1440px] mx-auto p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">
          Campus Admin Management
        </h1>
        <p className="text-muted-foreground">
          Assign a campus admin to each BISU campus
        </p>
      </div>

      <SuperAdminAdminsPanel
        initialAdmins={initialAdmins}
        onCreateAdmin={onCreateAdmin}
        basePath="/super-admin/admins"
        showTitle={false}
      />
    </div>
  );
}
