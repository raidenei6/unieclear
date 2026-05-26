"use client";

import { AdminUsersPanel } from "@/components/shared/eclearance/admin-users-panel";
import type { AdminUser, CreateUserInput } from "@/types/eclearance";

interface AdminUsersPageViewProps {
  initialUsers: AdminUser[];
  onCreateUser: (data: CreateUserInput) => Promise<void>;
  assignedCampus: string;
}

export function AdminUsersPageView({
  initialUsers,
  onCreateUser,
  assignedCampus,
}: AdminUsersPageViewProps) {
  return (
    <div className="max-w-[1440px] mx-auto p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">
          User Management
        </h1>
        <p className="text-muted-foreground">
          Create and manage users for {assignedCampus}
        </p>
      </div>

      <AdminUsersPanel
        initialUsers={initialUsers}
        onCreateUser={onCreateUser}
        basePath="/admin/users"
        showTitle={false}
        fixedCampus={assignedCampus}
      />
    </div>
  );
}
