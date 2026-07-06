"use client";

import { useState, useCallback, memo } from "react";
import { Sidebar } from "@/components/shared/eclearance/Sidebar";
import { RoleHeader } from "@/components/shared/eclearance/role-header";
import type { Role } from "@/lib/constants";

interface RoleShellProps {
  role: Role;
  userName?: string;
  campus?: string;
  designation?: string;
  organization?: string;
  onSignOut: () => Promise<void>;
  children: React.ReactNode;
  /** Clearance history for student role */
  clearances?: Array<{ clearanceId: number; schoolYear: string; semester: string; clearanceType: string }>;
  currentClearanceId?: number;
  /** Available roster periods for registrar */
  availablePeriods?: Array<{ id: number; schoolYear: string; semester: string }>;
}

function RoleShellComponent({
  role,
  userName,
  campus,
  designation,
  organization,
  onSignOut,
  children,
  clearances,
  currentClearanceId,
  availablePeriods,
}: RoleShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleMenuClick = useCallback(() => {
    setMobileOpen(true);
  }, []);

  const handleClose = useCallback(() => {
    setMobileOpen(false);
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Sidebar
        role={role}
        userName={userName}
        campus={campus}
        designation={designation}
        onSignOut={onSignOut}
        mobileOpen={mobileOpen}
        onClose={handleClose}
      />
      <RoleHeader
        role={role}
        userName={userName}
        campus={campus}
        designation={designation}
        organization={organization}
        onMenuClick={handleMenuClick}
        clearances={clearances}
        currentClearanceId={currentClearanceId}
        availablePeriods={availablePeriods}
      />
      <main className="lg:ml-64 pt-16 min-h-screen">{children}</main>
    </div>
  );
}

export const RoleShell = memo(RoleShellComponent);
