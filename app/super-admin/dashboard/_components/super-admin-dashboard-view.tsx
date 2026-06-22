"use client";

import { Users, Building2, School, Shield } from "lucide-react";
import { Card } from "@/components/shared/eclearance/Card";
import { SuperAdminAdminsPanel } from "@/components/shared/eclearance/super-admin-admins-panel";
import { Breadcrumb } from "@/components/shared/eclearance/Breadcrumb";
import type {
  CampusAdmin,
  CreateCampusAdminInput,
  SuperAdminDashboardStats,
} from "@/types/eclearance";

const ICONS = [Users, Shield, Building2, School];

interface SuperAdminDashboardViewProps {
  stats: SuperAdminDashboardStats;
  initialAdmins: CampusAdmin[];
  onCreateAdmin: (data: CreateCampusAdminInput) => Promise<void>;
}

export function SuperAdminDashboardView({
  stats,
  initialAdmins,
  onCreateAdmin,
}: SuperAdminDashboardViewProps) {
  return (
    <div className="p-8">
      <Breadcrumb
        items={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Dashboard" },
        ]}
      />
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">
          Super Admin Dashboard
        </h1>
        <p className="text-muted-foreground">
          Create and manage campus admin accounts across all BISU campuses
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

      <SuperAdminAdminsPanel
        initialAdmins={initialAdmins}
        onCreateAdmin={onCreateAdmin}
        basePath="/super-admin/dashboard"
      />
    </div>
  );
}
