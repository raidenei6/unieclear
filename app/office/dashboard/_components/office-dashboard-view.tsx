"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle, History, Search } from "lucide-react";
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
  SAMPLE_SCHOOL_YEARS,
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
  onSaveEvaluation: (
    evaluationId: number,
    status: string,
    remarks?: string
  ) => Promise<void>;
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
  onSaveEvaluation,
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

  const selectedSchoolYear =
    searchParams.get("schoolYear") ??
    clearance?.schoolYear ??
    activeClearance?.schoolYear ??
    DEFAULT_SCHOOL_YEAR;

  const selectedSemester =
    searchParams.get("semester") ??
    clearance?.semester ??
    activeClearance?.semester ??
    DEFAULT_SEMESTER;

  const schoolYears = useMemo(() => {
    const fromPeriods = periods.map((p) => p.schoolYear);
    return [...new Set([...SAMPLE_SCHOOL_YEARS, ...fromPeriods])].sort((a, b) =>
      b.localeCompare(a)
    );
  }, [periods]);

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
    pushPeriod(schoolYear, selectedSemester);
  };

  const handleSemesterChange = (semester: string) => {
    pushPeriod(selectedSchoolYear, semester);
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
    <div className="max-w-[1440px] mx-auto p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">
          Office Dashboard
        </h1>
        <p className="text-muted-foreground">
          {officeName || "Office"} — {campus}
        </p>
      </div>

      <Card className="mb-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <History className="w-4 h-4" />
            Clearance Period
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm mb-2">School Year</label>
              <Select
                value={selectedSchoolYear}
                onChange={(e) => handleSchoolYearChange(e.target.value)}
                disabled={isPending}
              >
                {schoolYears.map((sy) => (
                  <option key={sy} value={sy}>
                    {sy}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-sm mb-2">Semester</label>
              <Select
                value={selectedSemester}
                onChange={(e) => handleSemesterChange(e.target.value)}
                disabled={isPending}
              >
                {SEMESTER_OPTIONS.map((sem) => (
                  <option key={sem.value} value={sem.value}>
                    {sem.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {clearance ? (
            <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-border">
              <div className="flex-1 min-w-[200px]">
                <p className="font-medium">
                  {clearance.schoolYear} —{" "}
                  {SEMESTER_OPTIONS.find((s) => s.value === clearance.semester)
                    ?.label ?? clearance.semester}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Students assigned to {officeName} for evaluation
                </p>
              </div>
              <Badge
                variant={clearance.status === "Active" ? "active" : "inactive"}
              >
                {clearance.status}
              </Badge>
              {isHistorical && (
                <Badge variant="inactive">History (read-only)</Badge>
              )}
              {activeClearance && isHistorical && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleViewActive}
                  disabled={isPending}
                >
                  View active clearance
                </Button>
              )}
            </div>
          ) : (
            <div className="pt-1 border-t border-border space-y-2">
              <p className="text-sm text-muted-foreground">
                {periodExists
                  ? "No student records for this office in the selected period."
                  : `No clearance opened for ${selectedSchoolYear}, semester ${SEMESTER_OPTIONS.find((s) => s.value === selectedSemester)?.label ?? selectedSemester}.`}
              </p>
              {isRosterPreview && (
                <Badge variant="pending">Showing uploaded roster (preview)</Badge>
              )}
              {activeClearance && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleViewActive}
                  disabled={isPending}
                >
                  View active clearance (
                  {activeClearance.schoolYear},{" "}
                  {SEMESTER_OPTIONS.find(
                    (s) => s.value === activeClearance.semester
                  )?.label ?? activeClearance.semester}
                  )
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <CardTitle>
              Student Evaluations
              {isHistorical && (
                <span className="text-sm font-normal text-muted-foreground ml-2">
                  (archived)
                </span>
              )}
            </CardTitle>
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by Student ID or name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
                disabled={students.length === 0}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className={isPending ? "opacity-60" : ""}>
          {filtered.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              {students.length === 0
                ? "No students to display. Select a period above or wait for the registrar to open clearance."
                : "No students match your search."}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Year Level</TableHead>
                  <TableHead>Status</TableHead>
                  {canEdit && (
                    <TableHead className="text-right">Actions</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((student) => (
                  <TableRow key={`${student.id}-${student.studentId}`}>
                    <TableCell className="font-mono font-medium">
                      {student.studentId}
                    </TableCell>
                    <TableCell>{student.name}</TableCell>
                    <TableCell>{student.course}</TableCell>
                    <TableCell>{student.year}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          student.status === "Cleared"
                            ? "cleared"
                            : student.status === "Not Cleared"
                              ? "not-cleared"
                              : "pending"
                        }
                      >
                        {student.status}
                      </Badge>
                    </TableCell>
                    {canEdit && (
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEvaluate(student)}
                        >
                          Evaluate
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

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
    </div>
  );
}
