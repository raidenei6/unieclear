"use client";

import { AdminUsersPanel } from "@/components/shared/eclearance/admin-users-panel";
import type { AdminUser, CreateUserInput, CreateUserResult } from "@/types/eclearance";

interface AdminUsersPageViewProps {
  initialUsers: AdminUser[];
  onCreateUser: (data: CreateUserInput) => Promise<CreateUserResult>;
  onDeleteUser: (userId: number, role: string) => Promise<{ message: string }>;
  onDeleteAllUsers?: () => Promise<{ message: string; deletedCount: number }>;
  assignedCampus: string;
  officeOptions: { value: string; label: string }[];
  departmentOptions: { value: number; label: string }[];
  rankOptions: { value: string; label: string }[];
  roleOptions: { value: string; label: string }[];
  designationOptions: { value: number; label: string }[];
}

export function AdminUsersPageView({
  initialUsers,
  onCreateUser,
  onDeleteUser,
  onDeleteAllUsers,
  assignedCampus,
  officeOptions,
  departmentOptions,
  rankOptions,
  roleOptions,
  designationOptions,
}: AdminUsersPageViewProps) {
  return (
    <div className="p-3 sm:p-4 md:p-6 lg:p-8">
      <div className="mb-4 sm:mb-6 md:mb-8">
        <h1 className="font-heading text-base sm:text-lg md:text-xl lg:text-2xl font-semibold mb-1 sm:mb-2">
          User Management
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Create and manage users for {assignedCampus}
        </p>
      </div>

      <AdminUsersPanel
        initialUsers={initialUsers}
        onCreateUser={onCreateUser}
        onDeleteUser={onDeleteUser}
        onDeleteAllUsers={onDeleteAllUsers}
        basePath="/admin/users"
        showTitle={false}
        fixedCampus={assignedCampus}
        officeOptions={officeOptions}
        departmentOptions={departmentOptions}
        rankOptions={rankOptions}
        roleOptions={roleOptions}
        designationOptions={designationOptions}
      />
    </div>
  );
}
