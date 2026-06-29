"use client";

import React, { useState, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Menu, UserCircle, ChevronDown, Settings, X } from "lucide-react";
import { MENU } from "@/components/shared/eclearance/Sidebar";
import { ROLE_LABELS, ROLES, type Role } from "@/lib/constants";
import { Input } from "@/components/shared/eclearance/Input";
import { Button } from "@/components/shared/eclearance/Button";

interface RoleHeaderProps {
  role: Role;
  userName?: string;
  campus?: string;
  designation?: string;
  organization?: string;
  /** Opens the mobile sidebar drawer. */
  onMenuClick?: () => void;
  /** Clearance history for student role */
  clearances?: Array<{ clearanceId: number; schoolYear: string; semester: string; clearanceType: string }>;
  currentClearanceId?: number;
  /** Available roster periods for registrar monitoring */
  availablePeriods?: Array<{ id: number; schoolYear: string; semester: string }>;
  /** Current selected school year for registrar */
  currentSchoolYear?: string;
  /** Current selected semester for registrar */
  currentSemester?: string;
}

function usePageTitle(role: Role): string {
  const pathname = usePathname();
  const items = MENU[role] ?? [];
  const match = items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return match?.label ?? ROLE_LABELS[role];
}

export function RoleHeader({ role, userName, campus, designation, organization, onMenuClick, clearances, currentClearanceId, availablePeriods, currentSchoolYear, currentSemester }: RoleHeaderProps) {
  const title = usePageTitle(role);
  const router = useRouter();
  const [showClearanceDropdown, setShowClearanceDropdown] = React.useState(false);
  const [showSettingsModal, setShowSettingsModal] = React.useState(false);
  const [inputSchoolYear, setInputSchoolYear] = useState('');
  const [inputSemester, setInputSemester] = useState('');

  const isStudent = role === ROLES.STUDENT;
  const isOffice = role === ROLES.OFFICE;
  const isRegistrar = role === ROLES.REGISTRAR;
  const currentClearance = clearances?.find(c => c.clearanceId === currentClearanceId);
  
  // Find the latest year/semester from clearances
  const latestClearance = React.useMemo(() => {
    if (!clearances || clearances.length === 0) return null;
    
    // Sort by year (descending), then semester (descending)
    const sorted = [...clearances].sort((a, b) => {
      const yearCompare = b.schoolYear.localeCompare(a.schoolYear);
      if (yearCompare !== 0) return yearCompare;
      const semA = parseInt(a.semester, 10);
      const semB = parseInt(b.semester, 10);
      return semB - semA;
    });
    
    return sorted[0];
  }, [clearances]);
  
  // Pre-fill inputs from latest clearance when modal opens (student/office)
  // or from current period (registrar)
  useEffect(() => {
    if (showSettingsModal) {
      if (isRegistrar) {
        setInputSchoolYear(currentSchoolYear || '');
        setInputSemester(currentSemester || '');
      } else if (latestClearance) {
        setInputSchoolYear(latestClearance.schoolYear);
        setInputSemester(latestClearance.semester);
      }
    }
  }, [showSettingsModal, latestClearance, isRegistrar, currentSchoolYear, currentSemester]);

  const handleYearSelect = () => {
    if (!inputSchoolYear || !inputSemester) return;

    if (isRegistrar) {
      // Registrar navigates to monitoring page with period params
      router.push(`/registrar/monitoring?schoolYear=${inputSchoolYear}&semester=${inputSemester}`);
    } else {
      const basePath = isStudent ? '/student/dashboard' : '/office/dashboard';
      // Both student and office dashboard now use separate params
      router.push(`${basePath}?schoolYear=${inputSchoolYear}&semester=${inputSemester}`);
    }
    setShowSettingsModal(false);
  };

  // Find all clearances matching the input values
  const matchedClearances = clearances?.filter(
    c => c.schoolYear === inputSchoolYear && c.semester === inputSemester
  );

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
          {/* Settings icon for students, offices, and registrar */}
          {((isStudent || isOffice) && clearances && clearances.length > 0) ||
           (isRegistrar && availablePeriods && availablePeriods.length > 0) ? (
            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="p-2 rounded-lg text-[#4a4452] hover:bg-[#f4eefb]"
              aria-label="Settings"
            >
              <Settings className="h-5 w-5" />
            </button>
          ) : null}

          <div className="text-right hidden sm:block">
            <p className="text-sm font-bold text-[#271900] truncate">
              {userName || "User"}
            </p>
            <p className="text-xs text-[#4a4452]">
              {designation || ROLE_LABELS[role]}
              {organization ? ` · ${organization}` : campus ? ` · ${campus}` : ""}
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-[#4B1D8F] flex items-center justify-center overflow-hidden border border-[#7b7483] shrink-0">
            <UserCircle className="h-6 w-6 text-white" />
          </div>
        </div>
      </header>

      {/* Settings Modal for Students, Offices, and Registrar */}
      {showSettingsModal && (isStudent || isOffice || isRegistrar) && (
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
              <h3 className="text-sm font-semibold text-[#4a4452] mb-3">
                {isRegistrar ? "Select Clearance Period" : "Select Academic Year"}
              </h3>
              <div className="space-y-4">
                {isRegistrar ? (
                  // Registrar uses manual input like students/offices
                  <>
                    <div>
                      <label className="block text-sm mb-2 text-[#4a4452]">School Year</label>
                      <Input
                        placeholder="e.g., 2027-2028"
                        value={inputSchoolYear}
                        onChange={(e) => setInputSchoolYear(e.target.value)}
                        className="w-full"
                      />
                    </div>
                    <div>
                      <label className="block text-sm mb-2 text-[#4a4452]">Semester</label>
                      <Input
                        placeholder="e.g., 1 or 2"
                        value={inputSemester}
                        onChange={(e) => setInputSemester(e.target.value)}
                        className="w-full"
                      />
                    </div>
                    {availablePeriods && availablePeriods.some(p => p.schoolYear === inputSchoolYear && p.semester === inputSemester) && (
                      <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                        <p className="text-sm text-green-800">
                          Clearance period found for {inputSchoolYear} - Semester {inputSemester}
                        </p>
                      </div>
                    )}
                    {availablePeriods && !availablePeriods.some(p => p.schoolYear === inputSchoolYear && p.semester === inputSemester) && inputSchoolYear && inputSemester && (
                      <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                        <p className="text-sm text-yellow-800">
                          No clearance period found for {inputSchoolYear} - Semester {inputSemester}
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  // Student/Office uses manual input
                  <>
                    <div>
                      <label className="block text-sm mb-2 text-[#4a4452]">School Year</label>
                      <Input
                        placeholder="e.g., 2027-2028"
                        value={inputSchoolYear}
                        onChange={(e) => setInputSchoolYear(e.target.value)}
                        className="w-full"
                      />
                    </div>
                    <div>
                      <label className="block text-sm mb-2 text-[#4a4452]">Semester</label>
                      <Input
                        placeholder="e.g., 1 or 2"
                        value={inputSemester}
                        onChange={(e) => setInputSemester(e.target.value)}
                        className="w-full"
                      />
                    </div>
                    {matchedClearances && matchedClearances.length > 0 && (
                      <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                        <p className="text-sm text-green-800 font-semibold mb-2">
                          Found {matchedClearances.length} clearance(s) for {inputSchoolYear} - Semester {inputSemester}:
                        </p>
                        <ul className="text-sm text-green-800 list-disc list-inside space-y-1">
                          {matchedClearances.map((c) => (
                            <li key={c.clearanceId}>
                              {c.clearanceType.replace('_', ' ').toUpperCase()}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {(!matchedClearances || matchedClearances.length === 0) && inputSchoolYear && inputSemester && (
                      <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                        <p className="text-sm text-yellow-800">
                          {isOffice 
                            ? `This office is not assigned to any clearance for ${inputSchoolYear} - Semester ${inputSemester}. Please contact your registrar to assign this office to a clearance for this period.`
                            : `No clearance found for ${inputSchoolYear} - Semester ${inputSemester}`
                          }
                        </p>
                      </div>
                    )}
                  </>
                )}
                <Button
                  type="button"
                  onClick={handleYearSelect}
                  disabled={!inputSchoolYear || !inputSemester}
                  className="w-full"
                >
                  {isRegistrar ? "View Monitoring Data" : "View Clearance"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
