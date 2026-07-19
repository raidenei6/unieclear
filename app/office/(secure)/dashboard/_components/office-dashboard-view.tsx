"use client";

import { useEffect, useMemo, useState, useTransition, useCallback, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Edit, Search, X, Save, Flag, Check, XCircle, Plus, ClipboardList, ClipboardX, CheckCircle, Filter } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shared/eclearance/Table";
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
import { Select } from "@/components/shared/eclearance/Select";
import { Badge } from "@/components/shared/eclearance/Badge";
import { ConfirmationDialog } from "@/components/shared/eclearance/ConfirmationDialog";
import { BisuLoadingSpinner } from "@/components/shared/eclearance/BisuLoadingSpinner";
import {
  DEFAULT_SCHOOL_YEAR,
  DEFAULT_SEMESTER,
  SEMESTER_OPTIONS,
} from "@/lib/constants";
import { createOfficeSubUser, createOfficeSubUserAndAssign, unassignSubUsers, batchAssignSubUsers, batchUnassignSubUsers } from "@/lib/actions/office-user-actions";
import type {
  ClearanceCycle,
  EvaluationStudent,
  ClearanceTypeData,
} from "@/types/eclearance";

interface OfficeDashboardViewProps {
  students: EvaluationStudent[];
  clearance: ClearanceCycle | null;
  activeClearance: ClearanceCycle | null;
  periods: ClearanceCycle[];
  canEdit: boolean;
  isRosterPreview: boolean;
  campus: string;
  officeName: string;
  officeKey: string;
  clearanceTypes: ClearanceTypeData[];
  officeClearanceTypes: string[];
  officeClearances: Array<{
    clearanceId: number;
    schoolYear: string;
    semester: string;
    clearanceType: string;
  }>;
  onSaveEvaluation: (
    evaluationId: number,
    status: string,
    remarks?: string
  ) => Promise<void>;
  onClearAll: (clearanceId: number, officeKey: string) => Promise<void>;
  onUnclearAll: (clearanceId: number, officeKey: string) => Promise<void>;
  onCheckClearableBySDS: (evaluationId: number) => Promise<{ clearable: boolean; pendingOffices?: string[] }>;
  onAssignSubUser?: (evaluationId: number, subUserId: number | null) => Promise<{ message: string }>;
  subUsers?: Array<{ id: number; name: string; organization?: string; position?: string }>;
  organizations?: Array<{
    id: number;
    title: string;
    isActive: boolean;
  }>;
  positions?: Array<{
    id: number;
    positionKey: string;
    title: string;
    isActive: boolean;
    sortOrder: number;
  }>;
  departments?: Array<{
    id: number;
    departmentKey: string;
    title: string;
    isActive: boolean;
    sortOrder: number;
  }>;
  courseOrganizationMappings?: Array<{
    course: string;
    organizationCode: string;
  }>;
}

export function OfficeDashboardView({
  students: initialStudents,
  clearance,
  activeClearance,
  periods,
  canEdit,
  isRosterPreview,
  campus,
  officeName,
  officeKey,
  clearanceTypes,
  officeClearanceTypes,
  officeClearances,
  onSaveEvaluation,
  onClearAll,
  onUnclearAll,
  onCheckClearableBySDS,
  onAssignSubUser,
  subUsers,
  organizations,
  positions,
  departments,
  courseOrganizationMappings,
}: OfficeDashboardViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [students, setStudents] = useState(initialStudents);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<EvaluationStudent | null>(
    null
  );
  const [filterStatus, setFilterStatus] = useState<"all" | "hold" | "cleared">("all");
  const [selectedClearanceType, setSelectedClearanceType] = useState<string | null>(null);
  const [subUserApprovalFilter, setSubUserApprovalFilter] = useState<string>("all");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [clearableStatuses, setClearableStatuses] = useState<Record<number, boolean>>({});
  const [pendingOfficesMap, setPendingOfficesMap] = useState<Record<number, string[]>>({});
  const [isCheckingClearable, setIsCheckingClearable] = useState(false);
  const [clearingStudentId, setClearingStudentId] = useState<number | null>(null);
  const [notClearingStudentId, setNotClearingStudentId] = useState<number | null>(null);
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);
  const [isRefreshingDeanStatus, setIsRefreshingDeanStatus] = useState(false);
  
  // Filter bar state
  const [tempFilterStatus, setTempFilterStatus] = useState<"all" | "hold" | "cleared">("all");
  const [tempSubUserApproval, setTempSubUserApproval] = useState<string>("all");
  const [showPendingOfficesModal, setShowPendingOfficesModal] = useState(false);
  const [selectedStudentForPending, setSelectedStudentForPending] = useState<EvaluationStudent | null>(null);
  const [isLoadingPendingOffices, setIsLoadingPendingOffices] = useState(false);
  const [isLoadingClearanceSwitch, setIsLoadingClearanceSwitch] = useState(false);

  // Track if this is the initial mount to prevent unwanted navigation
  const isInitialMount = useRef(true);

  // Memoize search params to avoid recalculating on every render
  const selectedSchoolYearParam = useMemo(() => searchParams.get("schoolYear"), [searchParams]);
  const selectedSemesterParam = useMemo(() => searchParams.get("semester"), [searchParams]);
  const selectedYearParam = useMemo(() => searchParams.get("year"), [searchParams]);

  // Parse combined year parameter if present (e.g., "2028-2029-1" -> schoolYear: "2028-2029", semester: "1")
  const parsedSchoolYear = useMemo(() => {
    if (!selectedYearParam) return undefined;
    const parts = selectedYearParam.split('-');
    if (parts.length >= 3) {
      return `${parts[0]}-${parts[1]}`;
    }
    return undefined;
  }, [selectedYearParam]);

  const parsedSemester = useMemo(() => {
    if (!selectedYearParam) return undefined;
    const parts = selectedYearParam.split('-');
    if (parts.length >= 3) {
      return parts[2];
    }
    return undefined;
  }, [selectedYearParam]);

  // Prioritize URL params over active clearance when provided
  const finalSchoolYear = selectedSchoolYearParam || parsedSchoolYear;
  const finalSemester = selectedSemesterParam || parsedSemester;

  const filteredClearances = useMemo(() => {
    if ((finalSchoolYear || finalSemester) && officeClearances) {
      return officeClearances.filter(c =>
        (finalSchoolYear ? c.schoolYear === finalSchoolYear : true) &&
        (finalSemester ? c.semester === finalSemester : true)
      );
    }
    if (activeClearance) {
      return officeClearances.filter(c =>
        c.schoolYear === activeClearance.schoolYear &&
        c.semester === activeClearance.semester
      );
    }
    return [];
  }, [finalSchoolYear, finalSemester, officeClearances, activeClearance]);

  // Use filteredClearances directly - if empty, show empty state
  const displayClearances = filteredClearances;
  
  // Initial state: select matching clearance if URL params provided, otherwise select active clearance
  // Do NOT fall back to old clearances if no match for active period
  const [selectedClearance, setSelectedClearance] = useState(() => {
    // First check if clearanceId is provided in URL
    const urlClearanceId = searchParams.get('clearanceId');
    if (urlClearanceId && displayClearances && displayClearances.length > 0) {
      const matchingClearance = displayClearances.find(c =>
        c.clearanceId === parseInt(urlClearanceId)
      );
      if (matchingClearance) {
        return matchingClearance;
      }
    }
    // Then check schoolYear and semester
    if (finalSchoolYear && finalSemester && displayClearances && displayClearances.length > 0) {
      const matchingClearance = displayClearances.find(c =>
        c.schoolYear === finalSchoolYear &&
        c.semester === finalSemester
      );
      return matchingClearance || null;
    }
    // Try to select active clearance if no URL params
    if (activeClearance && displayClearances && displayClearances.length > 0) {
      const activeMatchingClearance = displayClearances.find(c =>
        c.schoolYear === activeClearance.schoolYear &&
        c.semester === activeClearance.semester
      );
      if (activeMatchingClearance) {
        return activeMatchingClearance;
      }
    }
    // Return null if no matching clearance (will show empty state)
    return null;
  });

  // Clear old URL params on mount if they don't match active clearance
  useEffect(() => {
    const urlSchoolYear = searchParams.get('schoolYear');
    const urlSemester = searchParams.get('semester');
    const urlClearanceId = searchParams.get('clearanceId');

    // If URL params exist but don't match active clearance, clear them
    // Only do this on initial mount, not on data reloads or manual navigation
    if (isInitialMount.current && activeClearance && (urlSchoolYear || urlSemester || urlClearanceId)) {
      const matchesActive = urlSchoolYear === activeClearance.schoolYear &&
                           urlSemester === activeClearance.semester;
      if (!matchesActive) {
        startTransition(() => {
          router.push('/office/dashboard', { scroll: false });
        });
      }
    }
    isInitialMount.current = false;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatically select the first clearance when year/semester changes and reload data
  useEffect(() => {
    if (displayClearances && displayClearances.length > 0) {
      const currentClearanceId = searchParams.get('clearanceId');
      
      // If clearanceId is in URL, select that specific clearance
      if (currentClearanceId) {
        const matchingClearance = displayClearances.find(c =>
          c.clearanceId === parseInt(currentClearanceId)
        );
        if (matchingClearance) {
          setSelectedClearance(matchingClearance);
          return;
        }
      }
      
      // If URL parameters are provided and match a clearance, select that one
      if (finalSchoolYear && finalSemester) {
        const matchingClearance = displayClearances.find(c =>
          c.schoolYear === finalSchoolYear &&
          c.semester === finalSemester
        );
        if (matchingClearance) {
          setSelectedClearance(matchingClearance);
          // Update URL with clearanceId if not already present
          if (!currentClearanceId) {
            startTransition(() => {
              router.push(`/office/dashboard?clearanceId=${matchingClearance.clearanceId}&schoolYear=${finalSchoolYear}&semester=${finalSemester}`, { scroll: false });
            });
          }
          return;
        }
        // If no matching clearance found for provided parameters, don't auto-select
        // This will show the empty state
        setSelectedClearance(null);
        return;
      }

      // If no URL parameters, try to select active clearance
      let clearanceToSelect = null;
      if (activeClearance) {
        const matchingClearance = displayClearances.find(c =>
          c.schoolYear === activeClearance.schoolYear &&
          c.semester === activeClearance.semester &&
          c.clearanceType === activeClearance.clearanceType
        );
        if (matchingClearance) {
          clearanceToSelect = matchingClearance;
        }
      }
      // Only select first clearance if no active clearance match and no active clearance exists
      if (!clearanceToSelect && !activeClearance && displayClearances.length > 0) {
        clearanceToSelect = displayClearances[0];
      }
      setSelectedClearance(clearanceToSelect);
      // Reload data with the selected clearance - only if different from current
      if (clearanceToSelect) {
        if (!currentClearanceId) {
          startTransition(() => {
            router.push(`/office/dashboard?clearanceId=${clearanceToSelect.clearanceId}&schoolYear=${clearanceToSelect.schoolYear}&semester=${clearanceToSelect.semester}`, { scroll: false });
          });
        }
      }
    } else if (activeClearance && !(finalSchoolYear || finalSemester)) {
      // If no clearances for active period and no manual selection, clear the selection
      setSelectedClearance(null);
    }
  }, [finalSchoolYear, finalSemester, searchParams]);

  // Turn off loading state when transition completes
  useEffect(() => {
    if (!isPending) {
      setIsLoadingClearanceSwitch(false);
    }
  }, [isPending]);

  const handleClearanceSelect = (clearance: { clearanceId: number; schoolYear: string; semester: string; clearanceType: string }) => {
    setIsLoadingClearanceSwitch(true);
    setSelectedClearance(clearance);
    startTransition(() => {
      router.push(`/office/dashboard?clearanceId=${clearance.clearanceId}&schoolYear=${clearance.schoolYear}&semester=${clearance.semester}`);
    });
  };

  const [allCleared, setAllCleared] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, startSaveTransition] = useTransition();
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [assigningStudent, setAssigningStudent] = useState<EvaluationStudent | null>(null);
  const [selectedSubUserId, setSelectedSubUserId] = useState<number | null>(null);
  const [selectedSubUserIds, setSelectedSubUserIds] = useState<number[]>([]);
  const [bulkAssignAction, setBulkAssignAction] = useState<"assign" | "unassign">("assign");
  const [showClearAllConfirm, setShowClearAllConfirm] = useState(false);
  const [showUnclearAllConfirm, setShowUnclearAllConfirm] = useState(false);
  const [showUnassignConfirm, setShowUnassignConfirm] = useState(false);
  const [showAssignSuccess, setShowAssignSuccess] = useState(false);
  const [unassignOrgId, setUnassignOrgId] = useState<string>("all");
  const [selectedUnassignSubUserIds, setSelectedUnassignSubUserIds] = useState<number[]>([]);

  const selectedSchoolYear =
    searchParams.get("schoolYear") ??
    clearance?.schoolYear ??
    activeClearance?.schoolYear ??
    (periods.length > 0 ? periods[0].schoolYear : "");

  const selectedSemester =
    searchParams.get("semester") ??
    clearance?.semester ??
    activeClearance?.semester ??
    (periods.length > 0 ? periods[0].semester : "");

  const schoolYears = useMemo(() => {
    const fromPeriods = periods.map((p) => p.schoolYear);
    const uniqueYears = [...new Set(fromPeriods)].sort((a, b) => b.localeCompare(a));
    // If no periods exist, return empty array to show no options
    return uniqueYears;
  }, [periods]);

  const semesters = useMemo(() => {
    const fromPeriods = periods
      .filter((p) => p.schoolYear === selectedSchoolYear)
      .map((p) => p.semester);
    return [...new Set(fromPeriods)].sort();
  }, [periods, selectedSchoolYear]);

  const isHistorical = clearance !== null && !canEdit;
  const periodExists = periods.some(
    (p) =>
      p.schoolYear === selectedSchoolYear && p.semester === selectedSemester
  );

  useEffect(() => {
    setStudents(initialStudents);
    setSelectedStudent(null);
  }, [initialStudents]);

  // Debounced search for automatic filtering
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Check clearable status for SDS office
  useEffect(() => {
    const checkClearableStatus = async () => {
      if (officeKey !== "student_development_services") {
        setClearableStatuses({});
        setPendingOfficesMap({});
        return;
      }

      setIsCheckingClearable(true);
      const statuses: Record<number, boolean> = {};
      const pendingOffices: Record<number, string[]> = {};

      // Run all SDS checks in parallel for faster execution
      const checkPromises = initialStudents.map(async (student) => {
        try {
          const result = await onCheckClearableBySDS(student.id);
          return { studentId: student.id, clearable: result.clearable, pendingOffices: result.pendingOffices };
        } catch (error) {
          // On error, default to clearable
          return { studentId: student.id, clearable: true, pendingOffices: undefined };
        }
      });

      const results = await Promise.all(checkPromises);

      results.forEach(({ studentId, clearable, pendingOffices: pending }) => {
        statuses[studentId] = clearable;
        if (pending) {
          pendingOffices[studentId] = pending;
        }
      });

      setClearableStatuses(statuses);
      setPendingOfficesMap(pendingOffices);

      // Automatically set status to "not_cleared" for students with pending offices
      setStudents((prev) =>
        prev.map((s) => {
          if (pendingOffices[s.id] && pendingOffices[s.id].length > 0 && s.status === "cleared") {
            return { ...s, status: "not_cleared" };
          }
          return s;
        })
      );

      setIsCheckingClearable(false);
    };

    // Defer to allow initial render to complete, then run checks
    const timeoutId = setTimeout(checkClearableStatus, 50);
    return () => clearTimeout(timeoutId);
  }, [initialStudents, officeKey, onCheckClearableBySDS]);

  const pushPeriod = (schoolYear: string, semester: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("schoolYear", schoolYear);
    params.set("semester", semester);
    startTransition(() => {
      router.replace(`/office/dashboard?${params.toString()}`, {
        scroll: false,
      });
    });
  };

  const handleSchoolYearChange = (schoolYear: string) => {
    // Get available semesters for the selected school year
    const availableSemesters = periods
      .filter((p) => p.schoolYear === schoolYear)
      .map((p) => p.semester);
    const uniqueSemesters = [...new Set(availableSemesters)].sort();

    // Use the first available semester if the current one doesn't exist for this school year
    const newSemester = uniqueSemesters.includes(selectedSemester)
      ? selectedSemester
      : uniqueSemesters[0] || "";
  };

  const handleViewActive = () => {
    if (!activeClearance) return;
    pushPeriod(activeClearance.schoolYear, activeClearance.semester);
  };

  const filtered = useMemo(() => {
    const result = students.filter(
      (s) =>
        (s.studentId.includes(debouncedSearchQuery) ||
        s.name.toLowerCase().includes(debouncedSearchQuery.toLowerCase())) &&
        (filterStatus === "all" ||
         (filterStatus === "hold" && s.status === "hold") ||
         (filterStatus === "cleared" && s.status === "cleared")) &&
        (subUserApprovalFilter === "all" ||
         (subUserApprovalFilter === "assigned" && s.assignedSubUserId !== null) ||
         (subUserApprovalFilter === "not_assigned" && s.assignedSubUserId === null)) &&
        (!selectedClearanceType || s.clearanceType === selectedClearanceType) &&
        (!selectedClearance || s.clearanceType === (typeof selectedClearance === 'string' ? selectedClearance : selectedClearance.clearanceType))
    );
    return result;
  }, [students, debouncedSearchQuery, filterStatus, subUserApprovalFilter, selectedClearanceType, selectedClearance]);

  const openEvaluate = useCallback((student: EvaluationStudent) => {
    if (!canEdit || student.id < 0) return;
    setSelectedStudent(student);
    setRemarks(student.remarks ?? "");
    setFormError(null);
  }, [canEdit]);

  const handleQuickClear = useCallback((student: EvaluationStudent) => {
    if (!canEdit || student.id < 0) return;
    setClearingStudentId(student.id);
    startSaveTransition(async () => {
      try {
        await onSaveEvaluation(student.id, "cleared", "");
        setStudents((prev) =>
          prev.map((s) =>
            s.id === student.id
              ? { ...s, status: "cleared", remarks: "" }
              : s
          )
        );
        // Re-check clearable status for SDS office after clearing
        if (officeKey === "student_development_services") {
          try {
            const result = await onCheckClearableBySDS(student.id);
            setClearableStatuses(prev => ({ ...prev, [student.id]: result.clearable }));
            setPendingOfficesMap(prev => ({ ...prev, [student.id]: result.pendingOffices || [] }));
          } catch (error) {
            console.error('Failed to re-check clearable status:', error);
          }
        }
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : "Failed to clear student."
        );
      } finally {
        setClearingStudentId(null);
      }
    });
  }, [canEdit, onSaveEvaluation, officeKey, onCheckClearableBySDS]);

  const handleNotCleared = useCallback((student: EvaluationStudent) => {
    if (!canEdit || student.id < 0) return;
    setNotClearingStudentId(student.id);
    startSaveTransition(async () => {
      try {
        await onSaveEvaluation(student.id, "not_cleared", "");
        setStudents((prev) =>
          prev.map((s) =>
            s.id === student.id
              ? { ...s, status: "not_cleared", remarks: "" }
              : s
          )
        );
        // Re-check clearable status for SDS office after not clearing
        if (officeKey === "student_development_services") {
          try {
            const result = await onCheckClearableBySDS(student.id);
            setClearableStatuses(prev => ({ ...prev, [student.id]: result.clearable }));
            setPendingOfficesMap(prev => ({ ...prev, [student.id]: result.pendingOffices || [] }));
          } catch (error) {
            console.error('Failed to re-check clearable status:', error);
          }
        }
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : "Failed to set student as not cleared."
        );
      } finally {
        setNotClearingStudentId(null);
      }
    });
  }, [canEdit, onSaveEvaluation, officeKey, onCheckClearableBySDS]);

  const handleRefreshDeanStatus = useCallback(async () => {
    if (officeKey !== "student_development_services") return;
    setIsRefreshingDeanStatus(true);
    const statuses: Record<number, boolean> = {};
    const pendingOffices: Record<number, string[]> = {};

    const checkPromises = initialStudents.map(async (student) => {
      try {
        const result = await onCheckClearableBySDS(student.id);
        return { studentId: student.id, clearable: result.clearable, pendingOffices: result.pendingOffices };
      } catch (error) {
        return { studentId: student.id, clearable: true, pendingOffices: undefined };
      }
    });

    const results = await Promise.all(checkPromises);

    results.forEach(({ studentId, clearable, pendingOffices: pending }) => {
      statuses[studentId] = clearable;
      if (pending) {
        pendingOffices[studentId] = pending;
      }
    });

    setClearableStatuses(statuses);
    setPendingOfficesMap(pendingOffices);
    setIsRefreshingDeanStatus(false);
  }, [officeKey, initialStudents, onCheckClearableBySDS]);

  const handleSave = useCallback(() => {
    if (!selectedStudent || !canEdit) return;
    setFormError(null);
    startSaveTransition(async () => {
      try {
        // If remarks are provided, set status to "hold"
        // If remarks are empty and student was on hold, release to "not_cleared"
        // If remarks are empty and student was not on hold, set to "cleared"
        let newStatus: string;
        if (remarks.trim()) {
          newStatus = "hold";
        } else if (selectedStudent.status === "hold") {
          newStatus = "not_cleared";
        } else {
          newStatus = "cleared";
        }

        await onSaveEvaluation(
          selectedStudent.id,
          newStatus,
          remarks
        );
        setStudents((prev) =>
          prev.map((s) =>
            s.id === selectedStudent.id
              ? { ...s, status: newStatus, remarks }
              : s
          )
        );
        setSelectedStudent(null);
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : "Failed to save evaluation."
        );
      }
    });
  }, [selectedStudent, canEdit, remarks, onSaveEvaluation]);

  const handleAssignSubUser = useCallback((student: EvaluationStudent) => {
    setAssigningStudent(student);
    setSelectedSubUserId(null);
  }, []);

  const handleSaveSubUserAssignment = () => {
    if (!assigningStudent || !onAssignSubUser) return;

    startSaveTransition(async () => {
      try {
        // Handle bulk unassign for "All Students"
        if (assigningStudent.id === -1 && bulkAssignAction === "unassign") {
          await batchUnassignSubUsers({
            officeKey: officeKey || "",
            studentIds: filtered.map(s => s.id),
          });
          setAssigningStudent(null);
          setSelectedSubUserId(null);
          setSelectedSubUserIds([]);
          alert("Successfully un-assigned sub-users");
          window.location.reload();
          return;
        }

        // For Student Government: assign single sub-user
        if (officeKey?.toLowerCase()?.includes("student_government") || officeKey === "ssg") {
          // If assigning to "All Students" (id: -1), assign all filtered students
          if (assigningStudent.id === -1) {
            // Skip students who are already cleared
            const notClearedStudents = filtered.filter(s => s.status !== "cleared");
            if (notClearedStudents.length > 0) {
              await batchAssignSubUsers({
                officeKey: officeKey || "",
                studentIds: notClearedStudents.map(s => s.id),
                subUserId: selectedSubUserId!,
              });
            }
          } else {
            // Skip if student is already cleared
            if (assigningStudent.status !== "cleared") {
              await onAssignSubUser(assigningStudent.id, selectedSubUserId);
            }
          }
          setAssigningStudent(null);
          setSelectedSubUserId(null);
          setShowAssignSuccess(true);
        } else {
          // For Student Organization: assign single sub-user
          if (assigningStudent.id === -1) {
            // Get the selected sub-user's organization
            const selectedSubUser = subUsers?.find(su => su.id === selectedSubUserId);
            const organization = selectedSubUser?.organization;

            // Filter students based on course-organization mapping
            let studentsToAssign = filtered;
            if (organization && courseOrganizationMappings) {
              // Find which courses are mapped to this organization
              const mappedCourses = courseOrganizationMappings
                .filter(mapping => mapping.organizationCode === organization)
                .map(mapping => mapping.course);

              if (mappedCourses.length > 0) {
                // Only assign students with courses mapped to this organization
                studentsToAssign = filtered.filter(s => mappedCourses.includes(s.course));
              }
            }

            // Skip students who are already cleared
            studentsToAssign = studentsToAssign.filter(s => s.status !== "cleared");

            if (studentsToAssign.length > 0) {
              await batchAssignSubUsers({
                officeKey: officeKey || "",
                studentIds: studentsToAssign.map(s => s.id),
                subUserId: selectedSubUserId!,
              });
            }
          } else {
            // Skip if student is already cleared
            if (assigningStudent.status !== "cleared") {
              await onAssignSubUser(assigningStudent.id, selectedSubUserId);
            }
          }
          setAssigningStudent(null);
          setSelectedSubUserId(null);
          setShowAssignSuccess(true);
        }
      } catch (err) {
        setFormError(err instanceof Error ? err.message : "Failed to assign sub-user");
      }
    });
  };

  // No open clearance for the selected period and no roster to preview means
  // there's no enrollment data for this semester.
  const noEnrollment = !clearance && students.length === 0;

  return (
    <div className="p-8">
      {/* Page subheading + actions (global header handles title/profile) */}
      <div className="mb-8 flex items-center justify-between sticky top-0 bg-white z-10 py-2">
        <div>
          <p className="text-sm text-[#4a4452]">
            {officeName} — {campus}
          </p>
          {officeClearanceTypes.length > 0 && (
            <p className="text-xs text-[#4a4452] mt-1">
              Handles: {officeClearanceTypes.map(ct => ct.replace('_', ' ').toUpperCase()).join(', ')}
            </p>
          )}
        </div>
      </div>

      {/* Campus-wide Active Clearance */}
      {activeClearance && (
        <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden mb-6">
          <CardHeader>
            <CardTitle className="text-lg">Current Active Clearances</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4 mb-4">
              <div className="flex-1">
                <div className="text-sm text-[#4a4452]">
                  School Year: <span className="font-medium">{activeClearance.schoolYear}</span>
                </div>
                <div className="text-sm text-[#4a4452]">
                  Semester: <span className="font-medium">{activeClearance.semester}</span>
                </div>
              </div>
            </div>
            <div className="flex gap-3 flex-wrap">
              {(activeClearance as any).allActiveClearances?.map((c: any) => (
                <div
                  key={c.id}
                  className={`px-4 py-2 rounded-lg border-2 ${
                    officeClearances.some(oc => 
                      oc.schoolYear === c.schoolYear && 
                      oc.semester === c.semester &&
                      oc.clearanceType === c.clearanceType
                    )
                      ? "bg-[#4b1d8f]/10 border-[#4b1d8f]"
                      : "bg-gray-50 border-gray-300"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Badge variant="active" className="text-xs font-bold">ACTIVE</Badge>
                    <span className="text-sm font-semibold text-[#271900]">
                      {c.clearanceType.replace('_', ' ').toUpperCase()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            {officeClearances.length > 0 && !(activeClearance as any).allActiveClearances?.some((c: any) => 
              officeClearances.some(oc => 
                oc.schoolYear === c.schoolYear && 
                oc.semester === c.semester &&
                oc.clearanceType === c.clearanceType
              )
            ) && (
              <div className="mt-3 p-2 bg-yellow-50 border border-yellow-200 rounded">
                <p className="text-xs text-yellow-800">
                  ⚠️ This office is not assigned to any of the current active clearances. Contact your registrar to assign this office to a clearance.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Clearance Cards */}
      {filteredClearances && filteredClearances.length > 0 && (
        <div className="mb-6 sticky top-16 bg-white z-10 py-2">
          <h3 className="font-bold text-[#271900] text-lg mb-4">Your Clearances</h3>
          <div className="flex gap-4 flex-wrap">
            {filteredClearances.map((c) => (
              <button
                key={c.clearanceId}
                onClick={() => handleClearanceSelect(c)}
                className={`px-6 py-4 rounded-xl border-2 transition-all ${
                  selectedClearance?.clearanceId === c.clearanceId
                    ? "bg-[#4b1d8f] text-white border-[#4b1d8f]"
                    : "bg-white text-[#271900] border-[#7b7483] hover:border-[#4b1d8f]"
                }`}
              >
                <div className="font-bold">{c.clearanceType.replace('_', ' ').toUpperCase()}</div>
                <div className="text-sm opacity-80">{c.schoolYear} - {c.semester}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Empty state when office has no clearances for active period */}
      {activeClearance && (!filteredClearances || filteredClearances.length === 0) && !(finalSchoolYear || finalSemester) && (
        <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden mb-6">
          <CardContent className="py-12 flex flex-col items-center text-center gap-3">
            <ClipboardX className="w-12 h-12 text-[#7b7483]" />
            <p className="text-lg font-bold text-[#271900]">
              No Clearances for Active Period
            </p>
            <p className="text-sm text-[#4a4452] max-w-md">
              {officeName} is not assigned to any clearance for the active period ({activeClearance.schoolYear} · Semester {activeClearance.semester}). Contact your registrar to assign this office to a clearance for this period.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Empty state when no clearances */}
      {(!officeClearances || officeClearances.length === 0) && (
        <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden mb-6">
          <CardContent className="py-12 flex flex-col items-center text-center gap-3">
            <ClipboardX className="w-12 h-12 text-[#7b7483]" />
            <p className="text-lg font-bold text-[#271900]">
              No Active Clearances
            </p>
            <p className="text-sm text-[#4a4452] max-w-md">
              There are no active clearances assigned to {officeName} right now. This office must have a head/director assigned and be added to a clearance cycle by the registrar. Contact your registrar to assign a head and add this office to a clearance.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Empty state when office is not assigned for selected year/semester */}
      {officeClearances && officeClearances.length > 0 && (!filteredClearances || filteredClearances.length === 0) && (finalSchoolYear || finalSemester) && (
        <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden mb-6">
          <CardContent className="py-12 flex flex-col items-center text-center gap-3">
            <ClipboardX className="w-12 h-12 text-[#7b7483]" />
            <p className="text-lg font-bold text-[#271900]">
              Office Not Assigned for This Period
            </p>
            <p className="text-sm text-[#4a4452] max-w-md">
              {officeName} is not assigned to any clearance for <span className="font-medium">{finalSchoolYear || 'the selected school year'}</span> · Semester <span className="font-medium">{finalSemester || 'the selected semester'}</span>. Please select a different period or contact your registrar to assign this office to a clearance for this period.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Student Evaluations Table Section */}
      {noEnrollment ? (
        <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden">
          <CardContent className="py-16 flex flex-col items-center text-center gap-3">
            <ClipboardX className="w-12 h-12 text-[#7b7483]" />
            <p className="text-lg font-bold text-[#271900]">
              No enrollment data for this semester
            </p>
            <p className="text-sm text-[#4a4452] max-w-md">
              There&apos;s no active clearance for{" "}
              <span className="font-medium">
                {selectedSchoolYear} · Semester {selectedSemester}
              </span>
              {clearance && (clearance as any).clearanceType && (
                <span className="font-medium">
                   ({(clearance as any).clearanceType.replace('_', ' ').toUpperCase()})
                </span>
              )}
              . Once the registrar opens a clearance for this period, enrolled
              students will appear here for evaluation.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="rounded-xl shadow-sm border border-[#7b7483] relative">
          {isRosterPreview && students.length > 0 && (
            <div className="px-6 py-3 bg-gray-100 border-b border-gray-200 text-sm text-gray-700">
              <span className="font-bold text-gray-900">Roster preview</span> —
              showing the admin&apos;s imported student list for{" "}
              <span className="font-medium">
                {selectedSchoolYear} · Semester {selectedSemester}
              </span>
              . This is read-only; evaluation opens once the registrar opens a
              clearance for this period.
            </div>
          )}
          {/* Table Header Tools */}
          <div className="p-6 border-b border-gray-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-[#271900] text-lg">Student Evaluations</h3>
              {clearance && (clearance as any).clearanceType && (
                <p className="text-xs text-[#4a4452] mt-1">
                  Clearance Type: <span className="font-semibold text-[#4b1d8f]">{(clearance as any).clearanceType.replace('_', ' ').toUpperCase()}</span>
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  console.log("Opening assign signatory modal");
                  setAssigningStudent({ id: -1, studentId: "", name: "All Students", status: "not_cleared", remarks: "", clearanceType: "", course: "", year: "" });
                  setBulkAssignAction("assign");
                }}
                disabled={isSaving}
                className="px-4 py-2 text-sm font-medium text-[#4b1d8f] hover:bg-[#4b1d8f]/10 border border-[#4b1d8f] rounded-lg"
              >
                Assign Signatory
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  console.log("Opening unassign modal");
                  setShowUnassignConfirm(true);
                }}
                disabled={isSaving}
                className="px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 border border-red-300 rounded-lg"
              >
                Un-Assign Signatory
              </Button>
              {canEdit && clearance && filtered.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    if (allCleared) {
                      setShowUnclearAllConfirm(true);
                    } else {
                      setShowClearAllConfirm(true);
                    }
                  }}
                  disabled={isSaving}
                  className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 border border-gray-300 rounded-lg"
                >
                  {allCleared ? "Unclear All" : "Clear All"}
                </Button>
              )}
              <div className="relative">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowFilterDropdown(!showFilterDropdown)}
                  className="px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 border border-gray-300 rounded-lg flex items-center gap-2"
                >
                  <Filter className="w-4 h-4" />
                  Filters
                </Button>
                {showFilterDropdown && (
                  <div className="absolute top-full right-0 mt-2 bg-white border border-gray-200 rounded-lg shadow-lg z-[9999] p-4 min-w-[300px] max-w-[calc(100vw-2rem)]">
                    <div className="space-y-4">
                      {/* Search Bar */}
                      <div>
                        <label className="text-xs font-medium text-[#4a4452] mb-1 block">Search</label>
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7b7483]" />
                          <Input
                            placeholder="Search by Student ID or name..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-10 pr-4 py-2 text-sm border border-[#7b7483] rounded-lg w-full focus:ring-[#330070] focus:border-[#330070] placeholder:text-[#7b7483]"
                            disabled={students.length === 0}
                          />
                        </div>
                        <p className="text-xs text-[#7b7483] mt-1">Searches automatically as you type</p>
                      </div>

                      {/* Status Section */}
                      <div className="pt-2 border-t border-gray-200">
                        <label className="text-xs font-medium text-[#4a4452] mb-2 block">Status</label>
                        <div className="flex gap-2">
                          <button
                            onClick={() => setFilterStatus("all")}
                            className={`px-3 py-2 text-sm rounded-md transition-colors ${
                              filterStatus === "all" ? "bg-[#4b1d8f] text-white" : "hover:bg-gray-100 text-gray-700 border border-gray-300"
                            }`}
                          >
                            All Status
                          </button>
                          <button
                            onClick={() => setFilterStatus("hold")}
                            className={`px-3 py-2 text-sm rounded-md transition-colors ${
                              filterStatus === "hold" ? "bg-[#4b1d8f] text-white" : "hover:bg-gray-100 text-gray-700 border border-gray-300"
                            }`}
                          >
                            Hold
                          </button>
                          <button
                            onClick={() => setFilterStatus("cleared")}
                            className={`px-3 py-2 text-sm rounded-md transition-colors ${
                              filterStatus === "cleared" ? "bg-[#4b1d8f] text-white" : "hover:bg-gray-100 text-gray-700 border border-gray-300"
                            }`}
                          >
                            Cleared
                          </button>
                        </div>
                      </div>

                      {/* Sub-User Approval Section */}
                      <div className="pt-2 border-t border-gray-200">
                        <label className="text-xs font-medium text-[#4a4452] mb-2 block">Sub-User Approval</label>
                        <div className="flex gap-2">
                          <button
                            onClick={() => setSubUserApprovalFilter("all")}
                            className={`px-3 py-2 text-sm rounded-md transition-colors ${
                              subUserApprovalFilter === "all" ? "bg-[#4b1d8f] text-white" : "hover:bg-gray-100 text-gray-700 border border-gray-300"
                            }`}
                          >
                            All
                          </button>
                          <button
                            onClick={() => setSubUserApprovalFilter("assigned")}
                            className={`px-3 py-2 text-sm rounded-md transition-colors ${
                              subUserApprovalFilter === "assigned" ? "bg-[#4b1d8f] text-white" : "hover:bg-gray-100 text-gray-700 border border-gray-300"
                            }`}
                          >
                            Assigned
                          </button>
                          <button
                            onClick={() => setSubUserApprovalFilter("not_assigned")}
                            className={`px-3 py-2 text-sm rounded-md transition-colors ${
                              subUserApprovalFilter === "not_assigned" ? "bg-[#4b1d8f] text-white" : "hover:bg-gray-100 text-gray-700 border border-gray-300"
                            }`}
                          >
                            Not Assigned
                          </button>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex gap-2 pt-2 border-t border-gray-200">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setFilterStatus("all");
                            setSubUserApprovalFilter("all");
                            setSearchQuery("");
                          }}
                          className="flex-1"
                        >
                          Clear
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => setShowFilterDropdown(false)}
                          className="flex-1 bg-[#4b1d8f] text-white hover:bg-[#3a175f]"
                        >
                          Close
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Main Data Table */}
          <div className="overflow-x-auto">
            <Table className="w-full text-left border-collapse">
              <TableHeader>
                <TableRow>
                  <TableHead>Student ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Year Level</TableHead>
                  <TableHead>Clearance Type</TableHead>
                  <TableHead>Status</TableHead>
                  {/* Show Dean column for SDS office in non-graduating and graduating clearance types */}
                  {officeKey === "student_development_services" && (selectedClearance?.clearanceType === "non_graduating" || selectedClearance?.clearanceType === "graduating") && (
                    <TableHead>Dean</TableHead>
                  )}
                  <TableHead>Sub-User Approval</TableHead>
                  {canEdit && (
                    <TableHead className="text-right">Actions</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoadingClearanceSwitch ? (
                  <TableRow>
                    <TableCell colSpan={canEdit ? (officeKey === "student_development_services" && (selectedClearance?.clearanceType === "non_graduating" || selectedClearance?.clearanceType === "graduating") ? 9 : 8) : (officeKey === "student_development_services" && (selectedClearance?.clearanceType === "non_graduating" || selectedClearance?.clearanceType === "graduating") ? 8 : 7)} className="text-center py-8">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="w-6 h-6 border-3 border-[#4b1d8f] border-t-transparent rounded-full animate-spin"></div>
                        <span className="text-sm text-[#4a4452]">Load Students...</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={canEdit ? (officeKey === "student_development_services" && (selectedClearance?.clearanceType === "non_graduating" || selectedClearance?.clearanceType === "graduating") ? 9 : 8) : (officeKey === "student_development_services" && (selectedClearance?.clearanceType === "non_graduating" || selectedClearance?.clearanceType === "graduating") ? 8 : 7)} className="text-center py-8 text-[#4a4452]">
                      {students.length === 0
                        ? "No students to display. Select a period above or wait for the registrar to open clearance."
                        : "No students match your search."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered
                    .slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
                    .map((student) => (
                    <TableRow 
                      key={`${student.id}-${student.studentId}`}
                      className={officeKey === "student_development_services" && selectedClearance?.clearanceType === "internal" ? "cursor-pointer hover:bg-gray-50" : ""}
                      onClick={async () => {
                        if (officeKey === "student_development_services" && selectedClearance?.clearanceType === "internal") {
                          setIsLoadingPendingOffices(true);
                          setSelectedStudentForPending(student);
                          setShowPendingOfficesModal(true);
                          
                          // Check if we already have the pending offices data
                          if (!pendingOfficesMap[student.id]) {
                            try {
                              const result = await onCheckClearableBySDS(student.id);
                              setPendingOfficesMap(prev => ({
                            ...prev,
                            [student.id]: result.pendingOffices || []
                          }));
                            } catch (error) {
                              console.error('Failed to check pending offices:', error);
                            }
                          }
                          
                          setIsLoadingPendingOffices(false);
                        }
                      }}
                    >
                      <TableCell className="font-medium">{student.studentId}</TableCell>
                      <TableCell className="font-bold">{student.name}</TableCell>
                      <TableCell>{student.course}</TableCell>
                      <TableCell>{student.year}</TableCell>
                      <TableCell>
                        <Badge
                          variant="default"
                          className="px-2 py-1 bg-[#4b1d8f]/10 text-[#4b1d8f] border border-[#4b1d8f]/20 rounded text-[10px] font-bold uppercase"
                        >
                          {student.clearanceType ? student.clearanceType.replace('_', ' ').toUpperCase() : '-'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            student.status === "cleared"
                              ? "cleared"
                              : student.status === "hold"
                              ? "hold"
                              : "not-cleared"
                          }
                          className="px-2 py-1 rounded text-[10px] font-bold uppercase"
                        >
                          {student.status === "hold" ? "Hold" : student.status === "cleared" ? "Cleared" : "Not Cleared"}
                        </Badge>
                      </TableCell>
                      {/* Dean column for SDS office in non-graduating and graduating clearance types */}
                      {officeKey === "student_development_services" && (selectedClearance?.clearanceType === "non_graduating" || selectedClearance?.clearanceType === "graduating") && (
                        <TableCell>
                          {isCheckingClearable ? (
                            <span className="px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-600 font-medium">
                              Loading...
                            </span>
                          ) : pendingOfficesMap[student.id] && (pendingOfficesMap[student.id].includes("Dean") || pendingOfficesMap[student.id].includes("Dean (Not Configured)")) ? (
                            <span className="px-2 py-1 rounded-full text-xs bg-yellow-100 text-yellow-700 font-medium">
                              Pending
                            </span>
                          ) : (
                            <span className="px-2 py-1 rounded-full text-xs bg-green-100 text-green-700 font-medium">
                              Cleared
                            </span>
                          )}
                        </TableCell>
                      )}
                      <TableCell>
                        {(officeKey?.toLowerCase()?.includes("student_government") || officeKey === "ssg") ? (
                          // Student Government: Show multi-level approvals
                          student.subUserAssignments && student.subUserAssignments.length > 0 ? (
                            <div className="space-y-1">
                              {student.subUserAssignments.map((assignment) => (
                                <div key={assignment.subUserId}>
                                  {assignment.approvedAt ? (
                                    <span className="px-2 py-1 rounded-full text-xs bg-green-100 text-green-700 font-medium">
                                      Approved
                                    </span>
                                  ) : (
                                    <span className="px-2 py-1 rounded-full text-xs bg-yellow-100 text-yellow-700 font-medium">
                                      Pending
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-600 font-medium">
                              Not Assigned
                            </span>
                          )
                        ) : (
                          // Student Organization and other offices: Show single assignment
                          student.assignedSubUserId ? (
                            student.subUserApprovedAt ? (
                              <span className="px-2 py-1 rounded-full text-xs bg-green-100 text-green-700 font-medium">
                                Approved
                              </span>
                            ) : (
                              <span className="px-2 py-1 rounded-full text-xs bg-yellow-100 text-yellow-700 font-medium">
                                Pending
                              </span>
                            )
                          ) : (
                            <span className="px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-600 font-medium">
                              Not Assigned
                            </span>
                          )
                        )}
                      </TableCell>
                      {canEdit && (
                        <TableCell className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {/* Only show clear button if: not SDS office, or SDS office and student is clearable */}
                            {/* For SDS office in non-graduating and graduating, also check if dean has approved */}
                            {/* For Student Organization, also check if sub-user has approved */}
                            {/* For Student Government, check if all assigned sub-users have approved */}
                            {(officeKey !== "student_development_services" || clearableStatuses[student.id] !== false) &&
                            !(officeKey === "student_development_services" && (selectedClearance?.clearanceType === "non_graduating" || selectedClearance?.clearanceType === "graduating") && pendingOfficesMap[student.id] && pendingOfficesMap[student.id].includes("Dean")) ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleQuickClear(student)}
                                disabled={
                                  student.id < 0 ||
                                  isHistorical ||
                                  isCheckingClearable ||
                                  clearingStudentId === student.id ||
                                  (() => {
                                    // For SDS office in non-graduating and graduating: check if dean has approved
                                    if (officeKey === "student_development_services" && (selectedClearance?.clearanceType === "non_graduating" || selectedClearance?.clearanceType === "graduating")) {
                                      if (pendingOfficesMap[student.id] && pendingOfficesMap[student.id].includes("Dean")) {
                                        return true; // Disable - Dean must approve first
                                      }
                                    }
                                    // For Student Government: enforce multi-level approval flow
                                    if (officeKey?.toLowerCase()?.includes("student_government") || officeKey === "ssg") {
                                      if (student.subUserAssignments && student.subUserAssignments.length > 0) {
                                        const governorAssignment = student.subUserAssignments.find(a => a.positionTitle === "Governor");
                                        const presidentAssignment = student.subUserAssignments.find(a => a.positionTitle === "President");
                                        
                                        // If Governor is assigned, must approve first
                                        if (governorAssignment && !governorAssignment.approvedAt) {
                                          return true; // Disable - Governor must approve first
                                        }
                                        
                                        // If President is assigned, must approve after Governor
                                        if (presidentAssignment && !presidentAssignment.approvedAt) {
                                          // Only require President approval if Governor has approved or no Governor assigned
                                          if (!governorAssignment || governorAssignment.approvedAt) {
                                            return true; // Disable - President must approve
                                          }
                                        }
                                        
                                        // Check if any other positions are pending
                                        return student.subUserAssignments.some(a => 
                                          a.positionTitle !== "Governor" && a.positionTitle !== "President" && !a.approvedAt
                                        );
                                      }
                                    } else {
                                      // For all other offices (including Student Organization): check single sub-user approval
                                      return !!student.assignedSubUserId && !student.subUserApprovedAt;
                                    }
                                    return false;
                                  })() ||
                                  false
                                }
                                className="p-2 text-green-600 hover:bg-green-50 rounded-full transition-colors inline-flex items-center justify-center"
                                title={
                                  (() => {
                                    // For SDS office in non-graduating and graduating: check if dean has approved
                                    if (officeKey === "student_development_services" && (selectedClearance?.clearanceType === "non_graduating" || selectedClearance?.clearanceType === "graduating")) {
                                      if (pendingOfficesMap[student.id] && pendingOfficesMap[student.id].includes("Dean")) {
                                        return "Student cannot be cleared yet - Dean must approve first";
                                      }
                                    }
                                    // For Student Government: enforce multi-level approval flow
                                    if (officeKey?.toLowerCase()?.includes("student_government") || officeKey === "ssg") {
                                      if (student.subUserAssignments && student.subUserAssignments.length > 0) {
                                        const governorAssignment = student.subUserAssignments.find(a => a.positionTitle === "Governor");
                                        const presidentAssignment = student.subUserAssignments.find(a => a.positionTitle === "President");
                                      
                                        if (governorAssignment && !governorAssignment.approvedAt) {
                                          return "Student cannot be cleared yet - Governor must approve first";
                                        }
                                      
                                        if (presidentAssignment && !presidentAssignment.approvedAt) {
                                          if (!governorAssignment || governorAssignment.approvedAt) {
                                            return "Student cannot be cleared yet - President must approve first";
                                          }
                                        }
                                      
                                        const otherPending = student.subUserAssignments.filter(a => 
                                          a.positionTitle !== "Governor" && a.positionTitle !== "President" && !a.approvedAt
                                        );
                                        if (otherPending.length > 0) {
                                          return `Student cannot be cleared yet - ${otherPending.map(p => p.positionTitle).join(', ')} must approve first`;
                                        }
                                      }
                                    } else {
                                      // For all other offices (including Student Organization): check single sub-user approval
                                      if (student.assignedSubUserId && !student.subUserApprovedAt) {
                                        return "Student cannot be cleared yet - sub-user must approve first";
                                      }
                                    }
                                    return null;
                                  })() || "Clear student"
                                }
                              >
                                {clearingStudentId === student.id ? (
                                  <div className="w-4 h-4 border-2 border-green-600 rounded-full animate-spin"></div>
                                ) : (
                                  <Check className="h-5 w-5" />
                                )}
                              </Button>
                            ) : (
                              <div
                                className="p-2 text-gray-400 rounded-full inline-flex items-center justify-center"
                                title="Student cannot be cleared yet - other offices must clear first"
                              >
                                <Check className="h-5 w-5" />
                              </div>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleNotCleared(student)}
                              disabled={student.id < 0 || isHistorical || notClearingStudentId === student.id}
                              className="p-2 text-gray-600 hover:bg-gray-50 rounded-full transition-colors inline-flex items-center justify-center"
                              title="Not cleared"
                            >
                              {notClearingStudentId === student.id ? (
                                <div className="w-4 h-4 border-2 border-gray-600 rounded-full animate-spin"></div>
                              ) : (
                                <XCircle className="h-5 w-5" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEvaluate(student)}
                              disabled={student.id < 0 || isHistorical}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-full transition-colors inline-flex items-center justify-center"
                              title="Flag student"
                            >
                              <Flag className="h-5 w-5" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Table Footer / Pagination */}
          {filtered.length > 0 && (
            <div className="px-6 py-4 bg-gray-100 border-t border-gray-200 flex items-center justify-between">
              <div className="text-xs text-[#4a4452] font-medium">
                Showing <span className="font-bold text-[#271900]">{(currentPage - 1) * itemsPerPage + 1}</span> to <span className="font-bold text-[#271900]">{Math.min(currentPage * itemsPerPage, filtered.length)}</span> of <span className="font-bold text-[#271900]">{filtered.length}</span> entries
              </div>
              <nav className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="flex items-center justify-center p-2 text-gray-600 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  <ChevronLeft className="h-5 w-5" />
                </Button>
                {(() => {
                  const totalPages = Math.ceil(filtered.length / itemsPerPage);
                  const pages = [];
                  
                  if (totalPages <= 7) {
                    // Show all pages if 7 or fewer
                    for (let i = 1; i <= totalPages; i++) {
                      pages.push(i);
                    }
                  } else {
                    // Always show first page
                    pages.push(1);
                    
                    if (currentPage <= 4) {
                      // Show pages 2-5 when current page is near the start
                      for (let i = 2; i <= 5; i++) {
                        pages.push(i);
                      }
                      pages.push('...');
                      pages.push(totalPages);
                    } else if (currentPage >= totalPages - 3) {
                      // Show pages near the end when current page is near the end
                      pages.push('...');
                      for (let i = totalPages - 4; i <= totalPages; i++) {
                        pages.push(i);
                      }
                    } else {
                      // Show pages around current page
                      pages.push('...');
                      for (let i = currentPage - 1; i <= currentPage + 1; i++) {
                        pages.push(i);
                      }
                      pages.push('...');
                      pages.push(totalPages);
                    }
                  }
                  
                  return pages.map((page, idx) => {
                    if (page === '...') {
                      return (
                        <span key={`ellipsis-${idx}`} className="px-2 text-[#4a4452]">
                          ...
                        </span>
                      );
                    }
                    return (
                      <Button
                        key={page}
                        variant={currentPage === page ? "primary" : "ghost"}
                        size="sm"
                        onClick={() => setCurrentPage(page as number)}
                        className={`min-w-[32px] h-8 flex items-center justify-center text-xs font-bold rounded-lg ${
                          currentPage === page
                            ? "bg-[#4b1d8f] text-white"
                            : "text-gray-600 hover:bg-gray-200"
                        }`}
                      >
                        {page}
                      </Button>
                    );
                  });
                })()}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.min(Math.ceil(filtered.length / itemsPerPage), p + 1))}
                  disabled={currentPage >= Math.ceil(filtered.length / itemsPerPage)}
                  className="flex items-center justify-center p-2 text-gray-600 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  <ChevronRight className="h-5 w-5" />
                </Button>
              </nav>
            </div>
          )}
        </Card>
      )}

      {selectedStudent && canEdit && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle>Flag Student</CardTitle>
              <p className="text-sm text-muted-foreground">
                {selectedStudent.studentId} — {selectedStudent.name}
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {formError && (
                <p className="text-sm text-error text-center">{formError}</p>
              )}
              <div>
                <label className="block text-sm mb-2">Remarks</label>
                <textarea
                  className="w-full px-3 py-2 bg-input-background border border-input rounded outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 resize-none"
                  rows={4}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Enter remarks to hold student..."
                />
              </div>
              {selectedStudent?.status === "hold" && (
                <div className="flex items-center gap-2 p-3 bg-orange-50 border border-orange-200 rounded-lg">
                  <Flag className="h-4 w-4 text-orange-600" />
                  <p className="text-sm text-orange-800">This student is currently on hold. You can release the hold by clearing the remarks above.</p>
                </div>
              )}
              <div className="flex gap-3 pt-4">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setSelectedStudent(null)}
                  disabled={isSaving}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1"
                  onClick={handleSave}
                  disabled={isSaving}
                >
                  <Save className="w-4 h-4" />
                  {isSaving ? "Saving..." : "Save"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Assign Signatory Modal */}
      {assigningStudent && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle>Assign Signatory</CardTitle>
              <p className="text-sm text-muted-foreground">
                {assigningStudent.id === -1 
                  ? "Assign a signatory to all students based on course-organization mapping"
                  : `${assigningStudent.studentId} — ${assigningStudent.name}`
                }
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {formError && (
                <p className="text-sm text-error text-center">{formError}</p>
              )}
              
              <div>
                <label className="block text-sm mb-2 font-medium">Select Signatory</label>
                <select
                  value={selectedSubUserId || ""}
                  onChange={(e) => setSelectedSubUserId(e.target.value ? Number(e.target.value) : null)}
                  className="w-full px-3 py-2 bg-input-background border border-input rounded outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
                >
                  <option value="">Select a signatory...</option>
                  {subUsers?.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name} {user.organization ? `(${user.organization})` : ''} {user.position ? `- ${user.position}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {selectedSubUserId && courseOrganizationMappings && (() => {
                const selectedSubUser = subUsers?.find(su => su.id === selectedSubUserId);
                const organization = selectedSubUser?.organization;
                if (!organization) return null;

                const mappedCourses = courseOrganizationMappings
                  .filter(mapping => mapping.organizationCode === organization)
                  .map(mapping => mapping.course);

                if (mappedCourses.length === 0) {
                  return <p className="text-sm text-blue-600">No courses mapped to this organization. All students will be assigned.</p>;
                }

                // Filter to only show courses that have students in the current filtered list
                const availableCourses = mappedCourses.filter(course =>
                      filtered.some((s) => s.course === course)
                    );

                if (availableCourses.length === 0) {
                  return <p className="text-sm text-blue-600">No students with mapped courses in current list.</p>;
                }

                return (
                  <div className="text-sm text-blue-600">
                    <p>This signatory will be assigned to students with courses:</p>
                    <p className="font-medium mt-1">{availableCourses.join(', ')}</p>
                    <p className="text-xs mt-1 text-blue-500">
                      {assigningStudent.id === -1
                        ? `Approximately ${filtered.filter((s) => availableCourses.includes(s.course)).length} of ${filtered.length} students will be assigned.`
                        : `Student course: ${assigningStudent.course}`
                      }
                    </p>
                  </div>
                );
              })()}

              <div className="flex gap-3 justify-end pt-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    setAssigningStudent(null);
                    setSelectedSubUserId(null);
                    setFormError(null);
                  }}
                  disabled={isSaving}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSaveSubUserAssignment}
                  disabled={isSaving || !selectedSubUserId}
                >
                  {isSaving ? "Assigning..." : "Assign"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Clear All Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={showClearAllConfirm}
        onClose={() => setShowClearAllConfirm(false)}
        onConfirm={() => {
          if (!clearance) return;
          startSaveTransition(async () => {
            try {
              // For Student Organization and Student Government, only clear unassigned students
              if (officeKey === "student_organization" || officeKey?.toLowerCase()?.includes("student_government") || officeKey === "ssg") {
                const studentsToClear = students.filter((s) => {
                  if (officeKey === "student_organization") {
                    // Clear only if not assigned to sub-user or sub-user has already approved
                    return !s.assignedSubUserId || s.subUserApprovedAt;
                  }
                  // For student_government, enforce Governor → President approval flow
                  if (officeKey?.toLowerCase()?.includes("student_government") || officeKey === "ssg") {
                    if (!s.subUserAssignments || s.subUserAssignments.length === 0) {
                      return true; // No assignments, can clear
                    }
                    
                    const governorAssignment = s.subUserAssignments.find(a => a.positionTitle === "Governor");
                    const presidentAssignment = s.subUserAssignments.find(a => a.positionTitle === "President");
                    
                    // If Governor is assigned, must approve first
                    if (governorAssignment && !governorAssignment.approvedAt) {
                      return false; // Cannot clear - Governor must approve first
                    }
                    
                    // If President is assigned, must approve after Governor
                    if (presidentAssignment && !presidentAssignment.approvedAt) {
                      if (!governorAssignment || governorAssignment.approvedAt) {
                        return false; // Cannot clear - President must approve
                      }
                    }
                    
                    // Check if any other positions are pending
                    return s.subUserAssignments.every(a => a.approvedAt);
                  }
                  return true;
                });

                // Batch clear all eligible students at once
                const studentIdsToClear = studentsToClear
                  .filter(s => s.status !== "hold")
                  .map(s => s.id);

                if (studentIdsToClear.length > 0) {
                  // Use the existing clearAllStudents function which is already optimized
                  await onClearAll(clearance.id, officeKey);
                }

                // Update local state
                setStudents((prev) =>
                  prev.map((s) => {
                    const shouldClear = studentsToClear.some(stc => stc.id === s.id);
                    return shouldClear && s.status !== "hold" ? { ...s, status: "cleared" } : s;
                  })
                );
              } else {
                // For other offices, clear all as before
                await onClearAll(clearance.id, officeKey);
                setStudents((prev) =>
                  prev.map((s) => s.status === "hold" ? s : { ...s, status: "cleared" })
                );
              }
              setAllCleared(true);
              setShowClearAllConfirm(false);
            } catch (err) {
              setFormError(
                err instanceof Error ? err.message : "Failed to clear all students."
              );
            }
          });
        }}
        title="Clear All Students"
        message={
          (officeKey === "student_organization" || officeKey?.toLowerCase()?.includes("student_government") || officeKey === "ssg")
            ? "This will clear only students not assigned to sub-users (or those already approved by sub-users). Students assigned to sub-users with pending approval will be skipped."
            : "Are you sure you want to clear all students without hold status? This action cannot be undone."
        }
        confirmText="Clear All"
        variant="primary"
        isSubmitting={isSaving}
      />

      {/* Unclear All Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={showUnclearAllConfirm}
        onClose={() => setShowUnclearAllConfirm(false)}
        onConfirm={() => {
          if (!clearance) return;
          startSaveTransition(async () => {
            try {
              await onUnclearAll(clearance.id, officeKey);
              setStudents((prev) =>
                prev.map((s) => s.status === "hold" ? s : { ...s, status: "not_cleared" })
              );
              setAllCleared(false);
              setShowUnclearAllConfirm(false);
            } catch (err) {
              setFormError(
                err instanceof Error ? err.message : "Failed to unclear all students."
              );
            }
          });
        }}
        title="Unclear All Students"
        message="Are you sure you want to unclear all students? This will set all students back to not cleared."
        confirmText="Unclear All"
        variant="destructive"
        isSubmitting={isSaving}
      />

      {/* Un-Assign Signatory Confirmation Dialog */}
      {showUnassignConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle>Un-Assign Signatories</CardTitle>
              <p className="text-sm text-muted-foreground">
                Select which signatories to un-assign from {filtered.length} student(s)
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm mb-2 font-medium">Select Signatory</label>
                <select
                  value={selectedUnassignSubUserIds.length > 0 ? String(selectedUnassignSubUserIds[0]) : ""}
                  onChange={(e) => {
                    if (e.target.value === "all") {
                      setSelectedUnassignSubUserIds(subUsers?.map(su => su.id) || []);
                    } else {
                      setSelectedUnassignSubUserIds(e.target.value ? [Number(e.target.value)] : []);
                    }
                  }}
                  className="w-full px-3 py-2 bg-input-background border border-input rounded outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
                >
                  <option value="">Select a signatory...</option>
                  <option value="all">All Signatories</option>
                  {subUsers?.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name} {user.organization ? `(${user.organization})` : ''} {user.position ? `- ${user.position}` : ''}
                    </option>
                  ))}
                </select>
              </div>
              
              <div className="flex gap-3 justify-end pt-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowUnassignConfirm(false);
                    setSelectedUnassignSubUserIds([]);
                  }}
                  disabled={isSaving}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    startSaveTransition(async () => {
                      try {
                        // Batch un-assign all selected signatories from all filtered students
                        await batchUnassignSubUsers({
                          officeKey: officeKey || "",
                          studentIds: filtered.map(s => s.id),
                        });

                        setShowUnassignConfirm(false);
                        setSelectedUnassignSubUserIds([]);
                        window.location.reload();
                      } catch (err) {
                        setFormError(
                          err instanceof Error ? err.message : "Failed to un-assign signatories."
                        );
                      }
                    });
                  }}
                  disabled={isSaving || selectedUnassignSubUserIds.length === 0}
                >
                  {isSaving ? "Processing..." : "Un-Assign"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Assignment Success Modal */}
      {showAssignSuccess && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <div className="flex items-center justify-center w-12 h-12 bg-green-100 rounded-full mx-auto mb-4">
                <Check className="w-6 h-6 text-green-600" />
              </div>
              <CardTitle className="text-center">Successfully Assigned Signatory</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-center text-muted-foreground">
                The signatory has been successfully assigned to the student(s).
              </p>
              <Button
                className="w-full"
                onClick={() => {
                  setShowAssignSuccess(false);
                  window.location.reload();
                }}
              >
                OK
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Pending Offices Modal for SDS */}
      {showPendingOfficesModal && selectedStudentForPending && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Pending Offices</CardTitle>
                <button
                  onClick={() => setShowPendingOfficesModal(false)}
                  className="p-1 rounded-lg text-[#4a4452] hover:bg-[#f4eefb]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-semibold text-[#271900] mb-1">{selectedStudentForPending.name}</p>
                <p className="text-xs text-[#4a4452]">Student ID: {selectedStudentForPending.studentId}</p>
                <p className="text-xs text-[#4a4452]">{selectedStudentForPending.course} · {selectedStudentForPending.year}</p>
              </div>
              <div className="border-t border-gray-200 pt-4">
                {isLoadingPendingOffices ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="w-8 h-8 border-4 border-[#4b1d8f] border-t-transparent rounded-full animate-spin"></div>
                  </div>
                ) : pendingOfficesMap[selectedStudentForPending.id] && pendingOfficesMap[selectedStudentForPending.id].length > 0 ? (
                  <div>
                    <p className="text-sm font-medium text-[#4a4452] mb-3">
                      {pendingOfficesMap[selectedStudentForPending.id].length} pending office(s):
                    </p>
                    <ul className="space-y-2">
                      {pendingOfficesMap[selectedStudentForPending.id].map((office, index) => (
                        <li key={index} className="flex items-center gap-2 text-sm text-[#4a4452]">
                          <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                          {office}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-sm text-green-600">
                    <CheckCircle className="h-5 w-5" />
                    All offices cleared
                  </div>
                )}
              </div>
              <Button
                className="w-full"
                onClick={() => setShowPendingOfficesModal(false)}
                disabled={isLoadingPendingOffices}
              >
                Close
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
