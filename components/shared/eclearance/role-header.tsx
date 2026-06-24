"use client";

import React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Menu, UserCircle, ChevronDown, Settings, X } from "lucide-react";
import { MENU } from "@/components/shared/eclearance/Sidebar";
import { ROLE_LABELS, ROLES, type Role } from "@/lib/constants";

interface RoleHeaderProps {
  role: Role;
  userName?: string;
  campus?: string;
  designation?: string;
  /** Opens the mobile sidebar drawer. */
  onMenuClick?: () => void;
  /** Clearance history for student role */
  clearances?: Array<{ clearanceId: number; schoolYear: string; semester: string; clearanceType: string }>;
  currentClearanceId?: number;
}

function usePageTitle(role: Role): string {
  const pathname = usePathname();
  const items = MENU[role] ?? [];
  const match = items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return match?.label ?? ROLE_LABELS[role];
}

export function RoleHeader({ role, userName, campus, designation, onMenuClick, clearances, currentClearanceId }: RoleHeaderProps) {
  const title = usePageTitle(role);
  const router = useRouter();
  const [showClearanceDropdown, setShowClearanceDropdown] = React.useState(false);
  const [showSettingsModal, setShowSettingsModal] = React.useState(false);

  const isStudent = role === ROLES.STUDENT;
  const isOffice = role === ROLES.OFFICE;
  const currentClearance = clearances?.find(c => c.clearanceId === currentClearanceId);
  
  // Get unique academic years sorted by most recent first
  const academicYears = clearances?.reduce((acc, c) => {
    const key = `${c.schoolYear} - ${c.semester}`;
    if (!acc.includes(key)) {
      acc.push(key);
    }
    return acc;
  }, [] as string[]) || [];

  academicYears.sort((a, b) => {
    // Sort by school year descending, then semester descending
    const [yearA, semA] = a.split(' - ');
    const [yearB, semB] = b.split(' - ');
    if (yearA !== yearB) return yearB.localeCompare(yearA);
    return semB.localeCompare(semA);
  });

  // Get current academic year from URL or from current clearance
  const searchParams = useSearchParams();
  const rawYear = searchParams.get('year');
  const schoolYearParam = searchParams.get('schoolYear');
  const semesterParam = searchParams.get('semester');
  
  // Convert URL format to display format (e.g., "2028-2029-1" -> "2028-2029 - 1")
  let selectedYear = '';
  if (rawYear) {
    const parts = rawYear.split('-');
    if (parts.length >= 3) {
      // Format: "2028-2029-1" -> "2028-2029 - 1"
      selectedYear = `${parts[0]}-${parts[1]} - ${parts[2]}`;
    } else {
      selectedYear = rawYear;
    }
  } else if (schoolYearParam && semesterParam) {
    // Handle separate schoolYear and semester parameters (used by office dashboard)
    selectedYear = `${schoolYearParam} - ${semesterParam}`;
  } else if (currentClearance) {
    selectedYear = `${currentClearance.schoolYear} - ${currentClearance.semester}`;
  }

  const handleYearSelect = (year: string) => {
    const basePath = isStudent ? '/student/dashboard' : '/office/dashboard';
    // Replace spaces with dashes for cleaner URL
    const encodedYear = year.replace(' - ', '-');
    router.push(`${basePath}?year=${encodedYear}`);
    setShowSettingsModal(false);
  };

  return (
    <>
      <header className="fixed top-0 left-0 lg:left-64 right-0 z-20 h-16 bg-white border-b border-[#ccc3d4] flex items-center justify-between gap-3 px-4 lg:px-8">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onMenuClick}
            className="lg:hidden -ml-1 p-2 rounded-lg text-[#4a4452] hover:bg-[#f4eefb]"
            aria-label="Open menu"
          >
            <Menu className="h-6 w-6" />
          </button>
          <h1 className="font-heading text-lg lg:text-xl font-semibold text-[#330070] truncate">
            {title}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {/* Settings icon for students and offices */}
          {(isStudent || isOffice) && academicYears.length > 0 && (
            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="p-2 rounded-lg text-[#4a4452] hover:bg-[#f4eefb]"
              aria-label="Settings"
            >
              <Settings className="h-5 w-5" />
            </button>
          )}

          <div className="text-right hidden sm:block">
            <p className="text-sm font-bold text-[#271900] truncate">
              {userName || "User"}
            </p>
            <p className="text-xs text-[#4a4452]">
              {designation || ROLE_LABELS[role]}
              {campus ? ` · ${campus}` : ""}
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-[#4B1D8F] flex items-center justify-center overflow-hidden border border-[#7b7483] shrink-0">
            <UserCircle className="h-6 w-6 text-white" />
          </div>
        </div>
      </header>

      {/* Settings Modal for Students and Offices */}
      {(isStudent || isOffice) && showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl shadow-lg w-full max-w-md mx-4">
            <div className="flex items-center justify-between p-4 border-b border-[#ccc3d4]">
              <h2 className="text-lg font-semibold text-[#330070]">Settings</h2>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="p-1 rounded-lg text-[#4a4452] hover:bg-[#f4eefb]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-4">
              <h3 className="text-sm font-semibold text-[#4a4452] mb-3">Select Academic Year</h3>
              <div className="space-y-2">
                {academicYears.map((year) => (
                  <button
                    key={year}
                    type="button"
                    onClick={() => handleYearSelect(year)}
                    className={`w-full text-left px-4 py-3 rounded-lg border-2 transition-all ${
                      year === selectedYear
                        ? 'bg-[#4b1d8f] text-white border-[#4b1d8f]'
                        : 'bg-white text-[#271900] border-[#7b7483] hover:border-[#4b1d8f]'
                    }`}
                  >
                    <div className="font-medium">{year}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
