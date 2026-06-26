"use client";

import { AdminOfficesMasterPanel } from "@/components/shared/eclearance/admin-offices-master-panel";
import type { OfficeRow } from "@/lib/supabase/queries";

interface AdminOfficeManagementViewProps {
  initialOffices: OfficeRow[];
  assignedCampus: string;
  onCreate: (data: { office_key: string; title: string; sort_order?: number }) => Promise<void>;
  onUpdate: (data: { office_id: number; title?: string; is_active?: boolean; sort_order?: number }) => Promise<void>;
  onDelete: (data: { office_id: number }) => Promise<void>;
  onDeleteAll: () => Promise<void>;
}

export function AdminOfficeManagementView({
  initialOffices,
  assignedCampus,
  onCreate,
  onUpdate,
  onDelete,
  onDeleteAll,
}: AdminOfficeManagementViewProps) {
  return (
    <div className="p-3 sm:p-4 md:p-6 lg:p-8">
      <div className="mb-4 sm:mb-6 md:mb-8">
        <h1 className="font-heading text-base sm:text-lg md:text-xl lg:text-2xl font-semibold mb-1 sm:mb-2">Office Management</h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Add, update, or delete offices for {assignedCampus}
        </p>
      </div>
      <AdminOfficesMasterPanel
        initialOffices={initialOffices}
        onCreate={onCreate}
        onUpdate={onUpdate}
        onDelete={onDelete}
        onDeleteAll={onDeleteAll}
      />
    </div>
  );
}
