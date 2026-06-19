"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Edit, Search, Settings, X, Save, Flag, Check, XCircle, Plus, Trash2, ClipboardList, ClipboardX } from "lucide-react";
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
import {
  DEFAULT_SCHOOL_YEAR,
  DEFAULT_SEMESTER,
  SEMESTER_OPTIONS,
} from "@/lib/constants";
import type {
  ClearanceCycle,
  EvaluationStudent,
  OfficeRequirement,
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
  requirements: OfficeRequirement[];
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
  onCreateRequirement: (
    title: string,
    description?: string
  ) => Promise<OfficeRequirement>;
  onUpdateRequirement: (
    id: number,
    title: string,
    description?: string
  ) => Promise<OfficeRequirement>;
  onDeleteRequirement: (id: number) => Promise<void>;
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
  requirements: initialRequirements,
  clearanceTypes,
  officeClearanceTypes,
  officeClearances,
  onSaveEvaluation,
  onClearAll,
  onUnclearAll,
  onCreateRequirement,
  onUpdateRequirement,
  onDeleteRequirement,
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
  const [selectedClearance, setSelectedClearance] = useState(
    officeClearances && officeClearances.length > 0
      ? officeClearances[0]
      : null
  );

  const handleClearanceSelect = (clearance: { clearanceId: number; schoolYear: string; semester: string; clearanceType: string }) => {
    setSelectedClearance(clearance);
    router.push(`/office/dashboard?clearanceId=${clearance.clearanceId}`);
  };

  const [allCleared, setAllCleared] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, startSaveTransition] = useTransition();
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [modalSchoolYear, setModalSchoolYear] = useState("");
  const [modalSemester, setModalSemester] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 7;

  // Requirements broadcast to all students of this office.
  const [requirements, setRequirements] = useState(initialRequirements);
  const [showRequirementModal, setShowRequirementModal] = useState(false);
  const [editingRequirement, setEditingRequirement] =
    useState<OfficeRequirement | null>(null);
  const [requirementTitle, setRequirementTitle] = useState("");
  const [requirementDescription, setRequirementDescription] = useState("");
  const [requirementError, setRequirementError] = useState<string | null>(null);
  const [isSavingRequirement, startRequirementTransition] = useTransition();

  useEffect(() => {
    setRequirements(initialRequirements);
  }, [initialRequirements]);

  const openCreateRequirement = () => {
    setEditingRequirement(null);
    setRequirementTitle("");
    setRequirementDescription("");
    setRequirementError(null);
    setShowRequirementModal(true);
  };

  const openEditRequirement = (req: OfficeRequirement) => {
    setEditingRequirement(req);
    setRequirementTitle(req.title);
    setRequirementDescription(req.description);
    setRequirementError(null);
    setShowRequirementModal(true);
  };

  const handleSaveRequirement = () => {
    setRequirementError(null);
    if (!requirementTitle.trim()) {
      setRequirementError("Title is required.");
      return;
    }
    startRequirementTransition(async () => {
      try {
        if (editingRequirement) {
          const updated = await onUpdateRequirement(
            editingRequirement.id,
            requirementTitle.trim(),
            requirementDescription.trim()
          );
          setRequirements((prev) =>
            prev.map((r) => (r.id === updated.id ? updated : r))
          );
        } else {
          const created = await onCreateRequirement(
            requirementTitle.trim(),
            requirementDescription.trim()
          );
          setRequirements((prev) => [created, ...prev]);
        }
        setShowRequirementModal(false);
        setEditingRequirement(null);
      } catch (err) {
        setRequirementError(
          err instanceof Error ? err.message : "Failed to save requirement."
        );
      }
    });
  };

  const handleDeleteRequirement = (req: OfficeRequirement) => {
    if (
      !confirm(`Delete requirement "${req.title}"? Students will no longer see it.`)
    ) {
      return;
    }
    startRequirementTransition(async () => {
      try {
        await onDeleteRequirement(req.id);
        setRequirements((prev) => prev.filter((r) => r.id !== req.id));
      } catch (err) {
        setRequirementError(
          err instanceof Error ? err.message : "Failed to delete requirement."
        );
      }
    });
  };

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
    const newSemester = uniqueSemesters.includes(modalSemester)
      ? modalSemester
      : uniqueSemesters[0] || "";

    setModalSchoolYear(schoolYear);
    setModalSemester(newSemester);
  };

  const handleSemesterChange = (semester: string) => {
    setModalSemester(semester);
  };

  const handleApplySettings = () => {
    pushPeriod(modalSchoolYear, modalSemester);
    setShowSettingsModal(false);
  };

  const handleOpenSettings = () => {
    setModalSchoolYear(selectedSchoolYear);
    setModalSemester(selectedSemester);
    setShowSettingsModal(true);
  };

  const handleViewActive = () => {
    if (!activeClearance) return;
    pushPeriod(activeClearance.schoolYear, activeClearance.semester);
  };

  const filtered = students.filter(
    (s) =>
      (s.studentId.includes(searchQuery) ||
      s.name.toLowerCase().includes(searchQuery.toLowerCase())) &&
      (filterStatus === "all" ||
       (filterStatus === "hold" && s.status === "hold") ||
       (filterStatus === "cleared" && s.status === "cleared")) &&
      (!selectedClearanceType || s.clearanceType === selectedClearanceType) &&
      (!selectedClearance || s.clearanceType === selectedClearance.clearanceType)
  );

  const openEvaluate = (student: EvaluationStudent) => {
    if (!canEdit || student.id < 0) return;
    setSelectedStudent(student);
    setRemarks(student.remarks ?? "");
    setFormError(null);
  };

  const handleQuickClear = (student: EvaluationStudent) => {
    if (!canEdit || student.id < 0) return;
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
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : "Failed to clear student."
        );
      }
    });
  };

  const handleNotCleared = (student: EvaluationStudent) => {
    if (!canEdit || student.id < 0) return;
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
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : "Failed to set student as not cleared."
        );
      }
    });
  };

  const handleSave = () => {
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
  };

  // No open clearance for the selected period and no roster to preview means
  // there's no enrollment data for this semester.
  const noEnrollment = !clearance && students.length === 0;

  return (
    <div className="p-8">
      {/* Page subheading + actions (global header handles title/profile) */}
      <div className="mb-8 flex items-center justify-between">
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
        <button
          className="p-2 text-[#4a4452] hover:bg-[#ffdea7] rounded-full transition-colors flex items-center justify-center"
          onClick={handleOpenSettings}
          title="System Settings"
        >
          <Settings className="h-5 w-5" />
        </button>
      </div>

      {/* Clearance Cards */}
      {officeClearances && officeClearances.length > 0 && (
        <div className="mb-6">
          <h3 className="font-bold text-[#271900] text-lg mb-4">Your Clearances</h3>
          <div className="flex gap-4 flex-wrap">
            {officeClearances.map((c) => (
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

      {/* Empty state when no clearances */}
      {(!officeClearances || officeClearances.length === 0) && (
        <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden mb-6">
          <CardContent className="py-12 flex flex-col items-center text-center gap-3">
            <ClipboardX className="w-12 h-12 text-[#7b7483]" />
            <p className="text-lg font-bold text-[#271900]">
              No Active Clearances
            </p>
            <p className="text-sm text-[#4a4452] max-w-md">
              There are no active clearances assigned to {officeName} right now. Contact your registrar to add this office to a clearance cycle.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Requirements broadcast to all students */}
      <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden mb-6">
        <div className="p-6 border-b border-[#ffdea7] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-[#4b1d8f]" />
            <h3 className="font-bold text-[#271900] text-lg">Requirements</h3>
            <span className="text-sm text-[#4a4452]">
              sent to all students of {officeName}
            </span>
          </div>
          <Button
            onClick={openCreateRequirement}
            disabled={isSavingRequirement}
            className="px-4 py-2 text-sm font-bold bg-[#330070] text-white hover:bg-[#4b1d8f] rounded-lg shadow-sm"
          >
            <Plus className="h-4 w-4" />
            New Requirement
          </Button>
        </div>
        {requirementError && !showRequirementModal && (
          <p className="px-6 pt-4 text-sm text-error">{requirementError}</p>
        )}
        {requirements.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-[#4a4452]">
            No requirements yet. Create one to notify all students of {officeName}.
          </p>
        ) : (
          <ul className="divide-y divide-[#ffdea7]">
            {requirements.map((req) => (
              <li
                key={req.id}
                className="px-6 py-4 flex items-start justify-between gap-4 hover:bg-[#fff2e1] transition-colors"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[#271900]">{req.title}</p>
                  {req.description && (
                    <p className="text-sm text-[#4a4452] mt-1 whitespace-pre-wrap">
                      {req.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEditRequirement(req)}
                    disabled={isSavingRequirement}
                    className="p-2 text-[#4a4452] hover:bg-[#ffdea7] rounded-full"
                    title="Edit requirement"
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteRequirement(req)}
                    disabled={isSavingRequirement}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-full"
                    title="Delete requirement"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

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
        <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden">
          {isRosterPreview && students.length > 0 && (
            <div className="px-6 py-3 bg-[#fff2e1] border-b border-[#ffdea7] text-sm text-[#4a4452]">
              <span className="font-bold text-[#271900]">Roster preview</span> —
              showing the admin&apos;s imported student list for{" "}
              <span className="font-medium">
                {selectedSchoolYear} · Semester {selectedSemester}
              </span>
              . This is read-only; evaluation opens once the registrar opens a
              clearance for this period.
            </div>
          )}
          {/* Table Header Tools */}
          <div className="p-6 border-b border-[#ffdea7] flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-[#271900] text-lg">Student Evaluations</h3>
              {clearance && (clearance as any).clearanceType && (
                <p className="text-xs text-[#4a4452] mt-1">
                  Clearance Type: <span className="font-semibold text-[#4b1d8f]">{(clearance as any).clearanceType.replace('_', ' ').toUpperCase()}</span>
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              {canEdit && clearance && filtered.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    if (allCleared) {
                      if (!confirm("Are you sure you want to unclear all students? This will set all students back to not cleared.")) {
                        return;
                      }
                      startSaveTransition(async () => {
                        try {
                          await onUnclearAll(clearance.id, officeKey);
                          setStudents((prev) =>
                            prev.map((s) => s.status === "hold" ? s : { ...s, status: "not_cleared" })
                          );
                          setAllCleared(false);
                        } catch (err) {
                          setFormError(
                            err instanceof Error ? err.message : "Failed to unclear all students."
                          );
                        }
                      });
                    } else {
                      if (!confirm("Are you sure you want to clear all students without hold status? This action cannot be undone.")) {
                        return;
                      }
                      startSaveTransition(async () => {
                        try {
                          await onClearAll(clearance.id, officeKey);
                          setStudents((prev) =>
                            prev.map((s) => s.status === "hold" ? s : { ...s, status: "cleared" })
                          );
                          setAllCleared(true);
                        } catch (err) {
                          setFormError(
                            err instanceof Error ? err.message : "Failed to clear all students."
                          );
                        }
                      });
                    }
                  }}
                  disabled={isSaving}
                  className="px-4 py-2 text-sm font-medium text-[#4a4452] hover:bg-[#ffebce] border border-[#7b7483] rounded-lg"
                >
                  {allCleared ? "Unclear All" : "Clear All"}
                </Button>
              )}
              <Select
                className="w-32"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as "all" | "hold" | "cleared")}
              >
                <option value="all">All Status</option>
                <option value="hold">Hold</option>
                <option value="cleared">Cleared</option>
              </Select>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7b7483]" />
                <Input
                  placeholder="Search by Student ID or name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-4 py-2 text-sm border border-[#7b7483] rounded-lg w-full md:w-64 focus:ring-[#330070] focus:border-[#330070] placeholder:text-[#7b7483]"
                  disabled={students.length === 0}
                />
              </div>
            </div>
          </div>

          {/* Main Data Table */}
          <div className="overflow-x-auto">
            <Table className="w-full text-left border-collapse">
              <TableHeader>
                <TableRow className="bg-[#ffebce] text-[#4a4452] uppercase text-[11px] font-bold tracking-wider">
                  <TableHead className="px-6 py-4 border-b border-[#ffdea7]">Student ID</TableHead>
                  <TableHead className="px-6 py-4 border-b border-[#ffdea7]">Name</TableHead>
                  <TableHead className="px-6 py-4 border-b border-[#ffdea7]">Course</TableHead>
                  <TableHead className="px-6 py-4 border-b border-[#ffdea7]">Year Level</TableHead>
                  <TableHead className="px-6 py-4 border-b border-[#ffdea7]">Clearance Type</TableHead>
                  <TableHead className="px-6 py-4 border-b border-[#ffdea7]">Status</TableHead>
                  {canEdit && (
                    <TableHead className="px-6 py-4 border-b border-[#ffdea7] text-right">Actions</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-[#ffdea7] text-sm">
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={canEdit ? 7 : 6} className="text-center py-8 text-[#4a4452]">
                      {students.length === 0
                        ? "No students to display. Select a period above or wait for the registrar to open clearance."
                        : "No students match your search."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered
                    .slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
                    .map((student) => (
                    <TableRow key={`${student.id}-${student.studentId}`} className="hover:bg-[#fff2e1] transition-colors">
                      <TableCell className="px-6 py-4 font-medium text-[#4a4452]">{student.studentId}</TableCell>
                      <TableCell className="px-6 py-4 font-bold text-[#271900]">{student.name}</TableCell>
                      <TableCell className="px-6 py-4 text-[#4a4452]">{student.course}</TableCell>
                      <TableCell className="px-6 py-4 text-[#4a4452]">{student.year}</TableCell>
                      <TableCell className="px-6 py-4">
                        <Badge
                          variant="default"
                          className="px-2 py-1 bg-[#4b1d8f]/10 text-[#4b1d8f] border border-[#4b1d8f]/20 rounded text-[10px] font-bold uppercase"
                        >
                          {student.clearanceType ? student.clearanceType.replace('_', ' ').toUpperCase() : '-'}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-6 py-4">
                        <Badge
                          variant={
                            student.status === "cleared"
                              ? "cleared"
                              : student.status === "hold"
                              ? "hold"
                              : "not-cleared"
                          }
                          className="px-2 py-1 bg-[#F4B942]/10 text-[#271900] border border-[#F4B942]/20 rounded text-[10px] font-bold uppercase"
                        >
                          {student.status === "hold" ? "Hold" : student.status === "cleared" ? "Cleared" : "Not Cleared"}
                        </Badge>
                      </TableCell>
                      {canEdit && (
                        <TableCell className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleQuickClear(student)}
                              disabled={student.id < 0 || isHistorical}
                              className="p-2 text-green-600 hover:bg-green-50 rounded-full transition-colors inline-flex items-center justify-center"
                              title="Clear student"
                            >
                              <Check className="h-5 w-5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleNotCleared(student)}
                              disabled={student.id < 0 || isHistorical}
                              className="p-2 text-gray-600 hover:bg-gray-50 rounded-full transition-colors inline-flex items-center justify-center"
                              title="Not cleared"
                            >
                              <XCircle className="h-5 w-5" />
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
            <div className="px-6 py-4 bg-[#ffebce] border-t border-[#ffdea7] flex items-center justify-between">
              <div className="text-xs text-[#4a4452] font-medium">
                Showing <span className="font-bold text-[#271900]">{(currentPage - 1) * itemsPerPage + 1}</span> to <span className="font-bold text-[#271900]">{Math.min(currentPage * itemsPerPage, filtered.length)}</span> of <span className="font-bold text-[#271900]">{filtered.length}</span> entries
              </div>
              <nav className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="flex items-center justify-center p-2 text-[#4a4452] hover:bg-[#ffdea7] rounded-lg transition-colors"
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
                            : "text-[#4a4452] hover:bg-[#ffdea7]"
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
                  className="flex items-center justify-center p-2 text-[#4a4452] hover:bg-[#ffdea7] rounded-lg transition-colors"
                >
                  <ChevronRight className="h-5 w-5" />
                </Button>
              </nav>
            </div>
          )}
        </Card>
      )}

        {/* Settings Modal */}
        {showSettingsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={() => setShowSettingsModal(false)}>
            <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-[#7b7483]" onClick={(e) => e.stopPropagation()}>
              {/* Modal Header */}
              <div className="px-6 py-4 bg-[#4b1d8f] text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Settings className="h-5 w-5" />
                  <h3 className="font-bold">System Settings</h3>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowSettingsModal(false)}
                  className="p-1 hover:bg-white/20 rounded-full transition-colors text-white"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>

              {/* Modal Body */}
              <div className="p-6 space-y-6">
                <p className="text-sm text-[#4a4452]">Configure the active academic period for your dashboard view.</p>
                <div className="space-y-4">
                  {/* School Year */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-[#330070] uppercase tracking-widest">Academic Year</label>
                    <Select
                      value={modalSchoolYear}
                      onChange={(e) => handleSchoolYearChange(e.target.value)}
                      className="w-full pl-4 pr-10 py-3 bg-[#fff8f3] border border-[#7b7483] rounded-xl text-[#271900] font-medium focus:ring-2 focus:ring-[#330070] focus:border-[#330070] appearance-none"
                    >
                      {schoolYears.map((sy) => (
                        <option key={sy} value={sy}>{sy}</option>
                      ))}
                    </Select>
                  </div>

                  {/* Semester */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-[#330070] uppercase tracking-widest">Active Semester</label>
                    <Select
                      value={modalSemester}
                      onChange={(e) => handleSemesterChange(e.target.value)}
                      className="w-full pl-4 pr-10 py-3 bg-[#fff8f3] border border-[#7b7483] rounded-xl text-[#271900] font-medium focus:ring-2 focus:ring-[#330070] focus:border-[#330070] appearance-none"
                    >
                      {semesters.map((sem) => (
                        <option key={sem} value={sem}>{sem}</option>
                      ))}
                    </Select>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-4 bg-[#fff2e1] border-t border-[#ffdea7] flex justify-end gap-3">
                <Button
                  variant="outline"
                  onClick={() => setShowSettingsModal(false)}
                  className="px-4 py-2 text-sm font-bold text-[#4a4452] hover:bg-[#ffdea7] rounded-lg"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleApplySettings}
                  className="px-6 py-2 text-sm font-bold bg-[#330070] text-white hover:bg-[#4b1d8f] rounded-lg shadow-sm shadow-[#330070]/20"
                >
                  Apply Changes
                </Button>
              </div>
            </div>
          </div>
        )}

      {showRequirementModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={() => setShowRequirementModal(false)}>
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-[#7b7483]" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 bg-[#4b1d8f] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <ClipboardList className="h-5 w-5" />
                <h3 className="font-bold">
                  {editingRequirement ? "Edit Requirement" : "New Requirement"}
                </h3>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowRequirementModal(false)}
                className="p-1 hover:bg-white/20 rounded-full transition-colors text-white"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="p-6 space-y-4">
              {requirementError && (
                <p className="text-sm text-error text-center">{requirementError}</p>
              )}
              <div>
                <label className="block text-sm mb-2 font-medium text-[#271900]">
                  Title *
                </label>
                <Input
                  value={requirementTitle}
                  onChange={(e) => setRequirementTitle(e.target.value)}
                  placeholder="e.g. Return all borrowed books"
                  maxLength={200}
                />
              </div>
              <div>
                <label className="block text-sm mb-2 font-medium text-[#271900]">
                  Description
                </label>
                <textarea
                  className="w-full px-3 py-2 bg-input-background border border-input rounded outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 resize-none"
                  rows={4}
                  value={requirementDescription}
                  onChange={(e) => setRequirementDescription(e.target.value)}
                  placeholder="Details students need to know to clear this office..."
                  maxLength={4000}
                />
              </div>
            </div>
            <div className="px-6 py-4 bg-[#fff2e1] border-t border-[#ffdea7] flex justify-end gap-3">
              <Button
                variant="outline"
                onClick={() => setShowRequirementModal(false)}
                disabled={isSavingRequirement}
                className="px-4 py-2 text-sm font-bold text-[#4a4452] hover:bg-[#ffdea7] rounded-lg"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSaveRequirement}
                disabled={isSavingRequirement}
                className="px-6 py-2 text-sm font-bold bg-[#330070] text-white hover:bg-[#4b1d8f] rounded-lg shadow-sm"
              >
                <Save className="w-4 h-4" />
                {isSavingRequirement ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </div>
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
    </div>
  );
}
