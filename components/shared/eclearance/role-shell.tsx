"use client";

import { Sidebar } from "@/components/shared/eclearance/Sidebar";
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
    <div className="flex h-screen bg-background">
      <Sidebar
        role={role}
        userName={userName}
        campus={campus}
        onSignOut={onSignOut}
      />
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
