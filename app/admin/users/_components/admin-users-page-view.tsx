"use client";

import { AdminUsersPanel } from "@/components/shared/eclearance/admin-users-panel";
import type { AdminUser, CreateUserInput, CreateUserResult } from "@/types/eclearance";

interface AdminUsersPageViewProps {
  initialUsers: AdminUser[];
  onCreateUser: (data: CreateUserInput) => Promise<CreateUserResult>;
  onDeleteUser: (userId: number, role: string) => Promise<{ message: string }>;
  assignedCampus: string;
  officeOptions: { value: string; label: string }[];
}

export function AdminUsersPageView({
  initialUsers,
  onCreateUser,
  onDeleteUser,
  assignedCampus,
  officeOptions,
}: AdminUsersPageViewProps) {
  return (
    <div className="p-8">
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
        onDeleteUser={onDeleteUser}
        basePath="/admin/users"
        showTitle={false}
        fixedCampus={assignedCampus}
        officeOptions={officeOptions}
      />
    </div>
  );
}
