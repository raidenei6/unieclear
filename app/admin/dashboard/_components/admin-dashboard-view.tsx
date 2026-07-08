"use client";

import { Users, GraduationCap, Building2, School } from "lucide-react";
import { Card } from "@/components/shared/eclearance/Card";
import { AdminUsersPanel } from "@/components/shared/eclearance/admin-users-panel";
import type {
  AdminDashboardStats,
  AdminUser,
  CreateUserInput,
  CreateUserResult,
} from "@/types/eclearance";

const ICONS = [Users, GraduationCap, Building2, School];

interface AdminDashboardViewProps {
  stats: AdminDashboardStats;
  initialUsers: AdminUser[];
  onCreateUser: (data: CreateUserInput) => Promise<CreateUserResult>;
  assignedCampus: string;
  officeOptions: { value: string; label: string }[];
}

export function AdminDashboardView({
  stats,
  initialUsers,
  onCreateUser,
  assignedCampus,
  officeOptions,
}: AdminDashboardViewProps) {
  return (
    <div className="p-3 sm:p-4 md:p-6 lg:p-8">
      <div className="mb-4 sm:mb-6 md:mb-8">
        <h1 className="font-heading text-base sm:text-lg md:text-xl lg:text-2xl font-semibold mb-1 sm:mb-2">
          Admin Dashboard
        </h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {stats.map((stat, index) => {
          const Icon = ICONS[index] ?? Users;
          return (
            <Card key={stat.label}>
              <div className="flex items-center gap-3 sm:gap-4 p-3 sm:p-4">
                <div
                  className={`w-10 h-10 sm:w-12 sm:h-12 ${stat.color} rounded-lg flex items-center justify-center flex-shrink-0`}
                >
                  <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm text-muted-foreground truncate">{stat.label}</p>
                  <p className="text-xl sm:text-2xl font-semibold">{stat.value}</p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <AdminUsersPanel
        initialUsers={initialUsers}
        onCreateUser={onCreateUser}
        basePath="/admin/dashboard"
        fixedCampus={assignedCampus}
        officeOptions={officeOptions}
        readOnly={true}
      />
    </div>
  );
}
