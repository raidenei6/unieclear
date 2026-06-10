"use client";

import { Sidebar } from "@/components/shared/eclearance/Sidebar";
import { RoleHeader } from "@/components/shared/eclearance/role-header";
import type { Role } from "@/lib/constants";

interface RoleShellProps {
  role: Role;
  userName?: string;
  campus?: string;
  onSignOut: () => Promise<void>;
  children: React.ReactNode;
}

export function RoleShell({
  role,
  userName,
  campus,
  onSignOut,
  children,
}: RoleShellProps) {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar
        role={role}
        userName={userName}
        campus={campus}
        onSignOut={onSignOut}
      />
      <RoleHeader
        role={role}
        userName={userName}
        campus={campus}
        onSignOut={onSignOut}
      />
      <main className="ml-64 pt-16 min-h-screen">{children}</main>
    </div>
  );
}
