"use client";

import { useState } from "react";
import { Sidebar } from "@/components/shared/eclearance/Sidebar";
import { RoleHeader } from "@/components/shared/eclearance/role-header";
import type { Role } from "@/lib/constants";

interface RoleShellProps {
  role: Role;
  userName?: string;
  campus?: string;
  designation?: string;
  onSignOut: () => Promise<void>;
  children: React.ReactNode;
  /** Clearance history for student role */
  clearances?: Array<{ clearanceId: number; schoolYear: string; semester: string; clearanceType: string }>;
  currentClearanceId?: number;
  /** Available roster periods for registrar */
  availablePeriods?: Array<{ id: number; schoolYear: string; semester: string }>;
  /** Whether user is assigned as a countersigner */
  isCountersigner?: boolean;
}

export function RoleShell({
  role,
  userName,
  campus,
  designation,
  onSignOut,
  children,
  clearances,
  currentClearanceId,
  availablePeriods,
  isCountersigner,
}: RoleShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <Sidebar
        role={role}
        userName={userName}
        campus={campus}
        designation={designation}
        onSignOut={onSignOut}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        isCountersigner={isCountersigner}
      />
      <RoleHeader
        role={role}
        userName={userName}
        campus={campus}
        designation={designation}
        onMenuClick={() => setMobileOpen(true)}
        clearances={clearances}
        currentClearanceId={currentClearanceId}
        availablePeriods={availablePeriods}
      />
      <main className="lg:ml-64 pt-16 min-h-screen">{children}</main>
    </div>
  );
}
