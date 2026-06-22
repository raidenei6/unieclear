"use client";

import { AdminUsersPanel } from "@/components/shared/eclearance/admin-users-panel";
import { Breadcrumb } from "@/components/shared/eclearance/Breadcrumb";
import type { AdminUser, CreateUserInput, CreateUserResult } from "@/types/eclearance";

interface AdminUsersPageViewProps {
  initialUsers: AdminUser[];
  onCreateUser: (data: CreateUserInput) => Promise<CreateUserResult>;
  onDeleteUser: (userId: number, role: string) => Promise<{ message: string }>;
  assignedCampus: string;
  officeOptions: { value: string; label: string }[];
  departmentOptions: { value: number; label: string }[];
  rankOptions: { value: string; label: string }[];
  roleOptions: { value: string; label: string }[];
}

export function AdminUsersPageView({
  initialUsers,
  onCreateUser,
  onDeleteUser,
  assignedCampus,
  officeOptions,
  departmentOptions,
  rankOptions,
  roleOptions,
}: AdminUsersPageViewProps) {
  return (
    <div className="p-8">
      <Breadcrumb
        items={[
          { label: "Admin", href: "/admin/dashboard" },
          { label: "User Management" },
        ]}
      />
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
        departmentOptions={departmentOptions}
        rankOptions={rankOptions}
        roleOptions={roleOptions}
      />
    </div>
  );
}
