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
}

export function AdminDashboardView({
  stats,
  initialUsers,
  onCreateUser,
  assignedCampus,
}: AdminDashboardViewProps) {
  return (
    <div className="max-w-[1440px] mx-auto p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">
          Admin Dashboard
        </h1>
        <p className="text-muted-foreground">
          Manage students and office staff for {assignedCampus}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, index) => {
          const Icon = ICONS[index] ?? Users;
          return (
            <Card key={stat.label}>
              <div className="flex items-center gap-4">
                <div
                  className={`w-12 h-12 ${stat.color} rounded-lg flex items-center justify-center`}
                >
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                  <p className="text-2xl font-semibold">{stat.value}</p>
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
      />
    </div>
  );
}
