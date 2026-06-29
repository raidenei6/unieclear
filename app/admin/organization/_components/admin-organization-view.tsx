"use client";

import { AdminOrganizationPanel } from "@/components/shared/eclearance/admin-organization-panel";
import type { OrganizationRow } from "@/lib/supabase/queries";

interface AdminOrganizationViewProps {
  initialOrganizations: OrganizationRow[];
  assignedCampus: string;
  onCreate: (data: { organization_code: string; title: string; description?: string; sort_order?: number }) => Promise<number>;
  onUpdate: (data: { organization_id: number; title?: string; description?: string; is_active?: boolean; sort_order?: number }) => Promise<void>;
  onDelete: (data: { organization_id: number }) => Promise<void>;
  onDeleteAll: () => Promise<void>;
}

export function AdminOrganizationView({
  initialOrganizations,
  assignedCampus,
  onCreate,
  onUpdate,
  onDelete,
  onDeleteAll,
}: AdminOrganizationViewProps) {
  return (
    <div className="p-3 sm:p-4 md:p-6 lg:p-8">
      <div className="mb-4 sm:mb-6 md:mb-8">
        <h1 className="font-heading text-base sm:text-lg md:text-xl lg:text-2xl font-semibold mb-1 sm:mb-2">Organization Management</h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Add, update, or delete organizations for {assignedCampus}
        </p>
      </div>
      <AdminOrganizationPanel
        initialOrganizations={initialOrganizations}
        onCreate={onCreate}
        onUpdate={onUpdate}
        onDelete={onDelete}
        onDeleteAll={onDeleteAll}
      />
    </div>
  );
}
