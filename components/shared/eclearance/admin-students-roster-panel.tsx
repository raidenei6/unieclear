"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, Trash2, AlertTriangle, Send, Filter } from "lucide-react";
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
import { Input } from "@/components/shared/eclearance/Input";
import { Select } from "@/components/shared/eclearance/Select";
import { Button } from "@/components/shared/eclearance/Button";
import { Badge } from "@/components/shared/eclearance/Badge";
import { Pagination } from "@/components/shared/eclearance/Pagination";
import { COURSES, YEAR_LEVELS } from "@/lib/constants";
import type { StudentRosterEntry } from "@/types/eclearance";

interface AdminStudentsRosterPanelProps {
  initialStudents: StudentRosterEntry[];
  onClearAll: () => Promise<{ removed: number }>;
}

export function AdminStudentsRosterPanel({
  initialStudents,
  onClearAll,
}: AdminStudentsRosterPanelProps) {
  const router = useRouter();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [students, setStudents] = useState(initialStudents);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [sentIds, setSentIds] = useState<Set<string>>(new Set());
  const [sendErrors, setSendErrors] = useState<Record<string, string>>({});
  const [isSendingAll, setIsSendingAll] = useState(false);
  const [page, setPage] = useState(1);
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);
  const [tempSearchQuery, setTempSearchQuery] = useState("");
  const [tempCourse, setTempCourse] = useState("all");
  const [tempYear, setTempYear] = useState("all");
  const [tempSchoolYear, setTempSchoolYear] = useState("all");
  const [tempSemester, setTempSemester] = useState("all");

  useEffect(() => {
    setStudents(initialStudents);
  }, [initialStudents]);

  const handleSendLink = async (student: StudentRosterEntry) => {
    if (!student.email) return;
    setSendingId(student.schoolId);
    setSendErrors((prev) => {
      const next = { ...prev };
      delete next[student.schoolId];
      return next;
    });
    try {
      const response = await fetch("/api/magic-link/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schoolId: student.schoolId, email: student.email }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to send magic link");
      }
      setSentIds((prev) => new Set(prev).add(student.schoolId));
    } catch (error) {
      setSendErrors((prev) => ({
        ...prev,
        [student.schoolId]:
          error instanceof Error ? error.message : "Failed to send magic link",
      }));
    } finally {
      setSendingId(null);
    }
  };

  const handleSendAll = async () => {
    // Require an explicit school year + semester so links go out for one period only.
    if (!hasPeriodSelected) return;

    // Eligible: in the current filter, has an email, no account yet, not already invited/sent.
    const pending = filteredStudents.filter(
      (s) =>
        s.email &&
        !s.hasAccount &&
        !s.linkSent &&
        !sentIds.has(s.schoolId)
    );
    if (pending.length === 0) return;

    setIsSendingAll(true);
    for (const student of pending) {
      setSendingId(student.schoolId);
      setSendErrors((prev) => {
        const next = { ...prev };
        delete next[student.schoolId];
        return next;
      });
      try {
        const response = await fetch("/api/magic-link/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            schoolId: student.schoolId,
            email: student.email,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Failed to send magic link");
        }
        setSentIds((prev) => new Set(prev).add(student.schoolId));
      } catch (error) {
        setSendErrors((prev) => ({
          ...prev,
          [student.schoolId]:
            error instanceof Error ? error.message : "Failed to send magic link",
        }));
      }
    }
    setSendingId(null);
    setIsSendingAll(false);
  };

  const pushParams = (updates: Record<string, string | undefined>) => {
    const urlParams = new URLSearchParams(params.toString());
    Object.entries(updates).forEach(([k, v]) => {
      if (v && v !== "all") urlParams.set(k, v);
      else urlParams.delete(k);
    });
    startTransition(() => {
      router.replace(`/admin/students?${urlParams.toString()}`, {
        scroll: false,
      });
    });
  };

  const handleClearAll = async () => {
    setIsClearing(true);
    try {
      await onClearAll();
      setStudents([]);
      setShowClearConfirm(false);
    } catch (error) {
      console.error("Failed to clear students:", error);
    } finally {
      setIsClearing(false);
    }
  };

  const uniqueCourses = [
    ...new Set(students.map((s) => s.course).filter(Boolean)),
  ].sort();

  const uniqueSchoolYears = [
    ...new Set(students.map((s) => s.schoolYear).filter(Boolean)),
  ].sort();

  const uniqueSemesters = [
    ...new Set(students.map((s) => s.semester).filter(Boolean)),
  ].sort();

  // Send All targets a single clearance period: both school year and semester
  // must be filtered to a specific value (not "All").
  const selectedSchoolYear = params.get("schoolYear");
  const selectedSemester = params.get("semester");
  const hasPeriodSelected =
    !!selectedSchoolYear &&
    selectedSchoolYear !== "all" &&
    !!selectedSemester &&
    selectedSemester !== "all";

  // Filter students based on URL params
  const filteredStudents = students.filter((student) => {
    const q = params.get("q")?.toLowerCase();
    const course = params.get("course");
    const year = params.get("year");
    const schoolYear = params.get("schoolYear");
    const semester = params.get("semester");

    if (q && !student.schoolId.includes(q) && !student.lastName.toLowerCase().includes(q) && !student.firstName.toLowerCase().includes(q) && !student.course?.toLowerCase().includes(q)) {
      return false;
    }
    if (course && course !== "all" && student.course !== course) {
      return false;
    }
    if (year && year !== "all" && student.yearLevel !== year) {
      return false;
    }
    if (schoolYear && schoolYear !== "all" && student.schoolYear !== schoolYear) {
      return false;
    }
    if (semester && semester !== "all" && student.semester !== semester) {
      return false;
    }
    return true;
  });

  const PAGE_SIZE = 5;
  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedStudents = filteredStudents.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  // Reset to first page whenever the filters change.
  useEffect(() => {
    setPage(1);
  }, [params]);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Uploaded Students</CardTitle>
          {students.length > 0 && (
            <div className="flex items-center gap-2">
              <div className="relative">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShowFilterDropdown(!showFilterDropdown);
                    setTempSearchQuery(params.get("q") ?? "");
                    setTempCourse(params.get("course") ?? "all");
                    setTempYear(params.get("year") ?? "all");
                    setTempSchoolYear(params.get("schoolYear") ?? "all");
                    setTempSemester(params.get("semester") ?? "all");
                  }}
                  className="px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 border border-gray-300 rounded-lg flex items-center gap-2"
                >
                  <Filter className="w-4 h-4" />
                  Filters
                </Button>
                {showFilterDropdown && (
                  <div className="absolute top-full right-0 mt-2 bg-white border border-gray-200 rounded-lg shadow-lg z-[9999] p-4 min-w-[400px] max-w-[calc(100vw-2rem)]">
                    <div className="space-y-4">
                      {/* Search Bar */}
                      <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1 block">Search</label>
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            placeholder="Search ID, name, or course..."
                            value={tempSearchQuery}
                            onChange={(e) => setTempSearchQuery(e.target.value)}
                            className="pl-10 pr-4 py-2 text-sm border rounded-lg w-full"
                          />
                        </div>
                      </div>

                      {/* Course Filter */}
                      <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1 block">Course</label>
                        <select
                          className="w-full border rounded-lg px-3 py-2 text-sm"
                          value={tempCourse}
                          onChange={(e) => setTempCourse(e.target.value)}
                        >
                          <option value="all">All Courses</option>
                          {uniqueCourses.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Year Filter */}
                      <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1 block">Year</label>
                        <select
                          className="w-full border rounded-lg px-3 py-2 text-sm"
                          value={tempYear}
                          onChange={(e) => setTempYear(e.target.value)}
                        >
                          <option value="all">All Years</option>
                          {YEAR_LEVELS.map((y) => (
                            <option key={y} value={y}>
                              {y}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* School Year Filter */}
                      <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1 block">School Year</label>
                        <select
                          className="w-full border rounded-lg px-3 py-2 text-sm"
                          value={tempSchoolYear}
                          onChange={(e) => setTempSchoolYear(e.target.value)}
                        >
                          <option value="all">All School Years</option>
                          {uniqueSchoolYears.map((sy) => (
                            <option key={sy} value={sy}>
                              {sy}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Semester Filter */}
                      <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1 block">Semester</label>
                        <select
                          className="w-full border rounded-lg px-3 py-2 text-sm"
                          value={tempSemester}
                          onChange={(e) => setTempSemester(e.target.value)}
                        >
                          <option value="all">All Semesters</option>
                          {uniqueSemesters.map((sem) => (
                            <option key={sem} value={sem}>
                              {sem}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex gap-2 pt-2 border-t border-gray-200">
                        <Button
                          size="sm"
                          onClick={() => {
                            pushParams({
                              q: tempSearchQuery || undefined,
                              course: tempCourse === "all" ? undefined : tempCourse,
                              year: tempYear === "all" ? undefined : tempYear,
                              schoolYear: tempSchoolYear === "all" ? undefined : tempSchoolYear,
                              semester: tempSemester === "all" ? undefined : tempSemester,
                            });
                            setShowFilterDropdown(false);
                          }}
                          className="flex-1 bg-[#4b1d8f] text-white hover:bg-[#3a175f]"
                        >
                          Apply Filters
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setTempSearchQuery("");
                            setTempCourse("all");
                            setTempYear("all");
                            setTempSchoolYear("all");
                            setTempSemester("all");
                            pushParams({
                              q: undefined,
                              course: undefined,
                              year: undefined,
                              schoolYear: undefined,
                              semester: undefined,
                            });
                            setShowFilterDropdown(false);
                          }}
                          className="flex-1"
                        >
                          Clear
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleSendAll}
                disabled={isSendingAll || isClearing || !hasPeriodSelected}
                title={
                  hasPeriodSelected
                    ? undefined
                    : "Select a specific school year and semester first"
                }
                className="flex items-center gap-2"
              >
                <Send className="w-4 h-4" />
                {isSendingAll ? "Sending..." : "Send All Magic Link"}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setShowClearConfirm(true)}
                disabled={isClearing || isSendingAll}
                className="flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Clear All
              </Button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className={isPending ? "opacity-60 pointer-events-none" : ""}>
          {filteredStudents.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              {students.length === 0 ? "No students uploaded yet. Paste your campus roster above." : "No students match the current filters."}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>School ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>College</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead>School Year</TableHead>
                  <TableHead>Semester</TableHead>
                  <TableHead>Login Account</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedStudents.map((student) => (
                  <TableRow
                    key={`${student.schoolId}-${student.schoolYear ?? "none"}-${student.semester ?? "none"}`}
                  >
                    <TableCell className="font-mono font-medium">
                      {student.schoolId}
                    </TableCell>
                    <TableCell className="font-medium">
                      {student.lastName}, {student.firstName}
                    </TableCell>
                    <TableCell>{student.email || "-"}</TableCell>
                    <TableCell>{student.college}</TableCell>
                    <TableCell>{student.course}</TableCell>
                    <TableCell>{student.yearLevel}</TableCell>
                    <TableCell>{student.schoolYear || "-"}</TableCell>
                    <TableCell>{student.semester || "-"}</TableCell>
                    <TableCell>
                      {student.hasAccount ? (
                        <Badge variant="active">Created</Badge>
                      ) : student.linkSent || sentIds.has(student.schoolId) ? (
                        <Badge variant="pending">Invited</Badge>
                      ) : (
                        <div className="flex flex-col gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleSendLink(student)}
                            disabled={!student.email || sendingId === student.schoolId}
                            className="flex items-center gap-1.5 w-fit"
                          >
                            <Send className="w-3.5 h-3.5" />
                            {sendingId === student.schoolId
                              ? "Sending..."
                              : "Send link"}
                          </Button>
                          {!student.email && (
                            <span className="text-xs text-muted-foreground">
                              No email on file
                            </span>
                          )}
                          {sendErrors[student.schoolId] && (
                            <span className="text-xs text-destructive">
                              {sendErrors[student.schoolId]}
                            </span>
                          )}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          <Pagination
            page={currentPage}
            pageSize={PAGE_SIZE}
            totalItems={filteredStudents.length}
            onPageChange={setPage}
          />
        </div>

        {/* Confirmation Modal */}
        {showClearConfirm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-background rounded-lg p-6 max-w-md w-full mx-4 shadow-lg">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-destructive/10 rounded-full flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6 text-destructive" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">Clear All Students?</h3>
                  <p className="text-sm text-muted-foreground">
                    This action cannot be undone
                  </p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                Are you sure you want to delete all {students.length} uploaded students?
                This will also remove all associated clearance data.
              </p>
              <div className="flex gap-3 justify-end">
                <Button
                  variant="outline"
                  onClick={() => setShowClearConfirm(false)}
                  disabled={isClearing}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleClearAll}
                  disabled={isClearing}
                >
                  {isClearing ? "Clearing..." : "Clear All"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
