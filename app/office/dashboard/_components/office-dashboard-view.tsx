"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle, Search, Settings, User } from "lucide-react";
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
import { Sidebar } from "@/components/shared/eclearance/Sidebar";
import {
  DEFAULT_SCHOOL_YEAR,
  DEFAULT_SEMESTER,
  SEMESTER_OPTIONS,
} from "@/lib/constants";
import type { ClearanceCycle, EvaluationStudent } from "@/types/eclearance";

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
  userName?: string;
  onSaveEvaluation: (
    evaluationId: number,
    status: string,
    remarks?: string
  ) => Promise<void>;
  onClearAll: (clearanceId: number, officeKey: string) => Promise<void>;
  onSignOut: () => Promise<void>;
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
  userName,
  onSaveEvaluation,
  onClearAll,
  onSignOut,
}: OfficeDashboardViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [students, setStudents] = useState(initialStudents);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<EvaluationStudent | null>(
    null
  );
  const [evaluationStatus, setEvaluationStatus] = useState("Pending");
  const [remarks, setRemarks] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, startSaveTransition] = useTransition();
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [modalSchoolYear, setModalSchoolYear] = useState("");
  const [modalSemester, setModalSemester] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 7;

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
      s.studentId.includes(searchQuery) ||
      s.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const openEvaluate = (student: EvaluationStudent) => {
    if (!canEdit || student.id < 0) return;
    setSelectedStudent(student);
    setEvaluationStatus(student.status);
    setRemarks(student.remarks ?? "");
    setFormError(null);
  };

  const handleSave = () => {
    if (!selectedStudent || !canEdit) return;
    setFormError(null);
    startSaveTransition(async () => {
      try {
        await onSaveEvaluation(
          selectedStudent.id,
          evaluationStatus,
          remarks
        );
        setStudents((prev) =>
          prev.map((s) =>
            s.id === selectedStudent.id
              ? { ...s, status: evaluationStatus, remarks }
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

  return (
    <div className="flex min-h-screen bg-[#fef7ff]">
      <Sidebar role="office" userName={userName} campus={campus} onSignOut={onSignOut} />

      {/* Main Content Area */}
      <main className="ml-64 flex-1 p-8">
        {/* Header Section */}
        <header className="mb-8 flex items-center justify-between border-b border-[#ccc3d4] pb-4">
          <div>
            <h2 className="text-2xl font-bold text-[#330070]">
              {officeName} — {campus}
            </h2>
          </div>
          <div className="flex items-center gap-3 ml-auto">
            <button
              className="p-2 text-[#4a4452] hover:bg-[#ffdea7] rounded-full transition-colors flex items-center justify-center"
              onClick={handleOpenSettings}
              title="System Settings"
            >
              <Settings className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-3 ml-3">
              <div className="text-right">
                <p className="text-sm font-bold text-[#271900]">{userName || "Office Staff"}</p>
                <p className="text-xs text-[#4a4452]">Office Staff</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#ffdea7] flex items-center justify-center overflow-hidden border border-[#7b7483]">
                <User className="h-6 w-6 text-[#4a4452]" />
              </div>
            </div>
          </div>
        </header>

        {/* Student Evaluations Table Section */}
        <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden">
          {/* Table Header Tools */}
          <div className="p-6 border-b border-[#ffdea7] flex flex-col md:flex-row md:items-center justify-between gap-4">
            <h3 className="font-bold text-[#271900] text-lg">Student Evaluations</h3>
            <div className="flex items-center gap-3">
              {canEdit && clearance && filtered.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    if (!confirm("Are you sure you want to clear all students? This action cannot be undone.")) {
                      return;
                    }
                    startSaveTransition(async () => {
                      try {
                        await onClearAll(clearance.id, officeKey);
                        setStudents((prev) =>
                          prev.map((s) => ({ ...s, status: "cleared" }))
                        );
                      } catch (err) {
                        setFormError(
                          err instanceof Error ? err.message : "Failed to clear all students."
                        );
                      }
                    });
                  }}
                  disabled={isSaving}
                  className="px-4 py-2 text-sm font-medium text-[#4a4452] hover:bg-[#ffebce] border border-[#7b7483] rounded-lg"
                >
                  Clear All
                </Button>
              )}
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
                  <TableHead className="px-6 py-4 border-b border-[#ffdea7]">Status</TableHead>
                  {canEdit && (
                    <TableHead className="px-6 py-4 border-b border-[#ffdea7] text-right">Actions</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-[#ffdea7] text-sm">
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={canEdit ? 6 : 5} className="text-center py-8 text-[#4a4452]">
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
                          variant={
                            student.status === "cleared"
                              ? "cleared"
                              : student.status === "not_cleared"
                              ? "not-cleared"
                              : "pending"
                          }
                          className="px-2 py-1 bg-[#F4B942]/10 text-[#271900] border border-[#F4B942]/20 rounded text-[10px] font-bold uppercase"
                        >
                          {student.status}
                        </Badge>
                      </TableCell>
                      {canEdit && (
                        <TableCell className="px-6 py-4 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEvaluate(student)}
                            disabled={student.id < 0 || isHistorical}
                            className="p-2 text-[#712edd] hover:bg-[#ebdcff] rounded-full transition-colors inline-flex items-center justify-center"
                          >
                            <CheckCircle className="h-5 w-5" />
                          </Button>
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
                  <CheckCircle className="h-5 w-5" />
                </Button>
                {Array.from({ length: Math.min(5, Math.ceil(filtered.length / itemsPerPage)) }, (_, i) => {
                  const pageNum = i + 1;
                  return (
                    <Button
                      key={pageNum}
                      variant={currentPage === pageNum ? "primary" : "ghost"}
                      size="sm"
                      onClick={() => setCurrentPage(pageNum)}
                      className={`min-w-[32px] h-8 flex items-center justify-center text-xs font-bold rounded-lg ${
                        currentPage === pageNum
                          ? "bg-[#4b1d8f] text-white"
                          : "text-[#4a4452] hover:bg-[#ffdea7]"
                      }`}
                    >
                      {pageNum}
                    </Button>
                  );
                })}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.min(Math.ceil(filtered.length / itemsPerPage), p + 1))}
                  disabled={currentPage >= Math.ceil(filtered.length / itemsPerPage)}
                  className="flex items-center justify-center p-2 text-[#4a4452] hover:bg-[#ffdea7] rounded-lg transition-colors"
                >
                  <CheckCircle className="h-5 w-5" />
                </Button>
              </nav>
            </div>
          )}
        </Card>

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
                  <CheckCircle className="h-5 w-5" />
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

      {selectedStudent && canEdit && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle>Evaluate Student</CardTitle>
              <p className="text-sm text-muted-foreground">
                {selectedStudent.studentId} — {selectedStudent.name}
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {formError && (
                <p className="text-sm text-error text-center">{formError}</p>
              )}
              <div>
                <label className="block text-sm mb-2">Status *</label>
                <Select
                  value={evaluationStatus}
                  onChange={(e) => setEvaluationStatus(e.target.value)}
                >
                  <option value="Pending">Pending</option>
                  <option value="Cleared">Cleared</option>
                  <option value="Not Cleared">Not Cleared</option>
                </Select>
              </div>
              <div>
                <label className="block text-sm mb-2">Remarks</label>
                <textarea
                  className="w-full px-3 py-2 bg-input-background border border-input rounded outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 resize-none"
                  rows={4}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                />
              </div>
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
                  disabled={
                    isSaving ||
                    (evaluationStatus === "Not Cleared" && !remarks.trim())
                  }
                >
                  <CheckCircle className="w-4 h-4" />
                  {isSaving ? "Saving..." : "Save Evaluation"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
      </main>
    </div>
  );
}
