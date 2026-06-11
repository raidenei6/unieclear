"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, Trash2, AlertTriangle } from "lucide-react";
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

  useEffect(() => {
    setStudents(initialStudents);
  }, [initialStudents]);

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

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Uploaded Students</CardTitle>
          {students.length > 0 && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setShowClearConfirm(true)}
              disabled={isClearing}
              className="flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              Clear All
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col lg:flex-row gap-4 mb-6">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search ID, name, or course..."
              defaultValue={params.get("q") ?? ""}
              onChange={(e) => pushParams({ q: e.target.value || undefined })}
              className="pl-10"
            />
          </div>
          <Select
            className="w-full lg:w-40"
            defaultValue={params.get("course") ?? "all"}
            onChange={(e) => pushParams({ course: e.target.value })}
          >
            <option value="all">All Courses</option>
            {uniqueCourses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Select
            className="w-full lg:w-40"
            defaultValue={params.get("year") ?? "all"}
            onChange={(e) => pushParams({ year: e.target.value })}
          >
            <option value="all">All Years</option>
            {YEAR_LEVELS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
          <Select
            className="w-full lg:w-40"
            defaultValue={params.get("schoolYear") ?? "all"}
            onChange={(e) => pushParams({ schoolYear: e.target.value })}
          >
            <option value="all">All School Years</option>
            {uniqueSchoolYears.map((sy) => (
              <option key={sy} value={sy}>
                {sy}
              </option>
            ))}
          </Select>
          <Select
            className="w-full lg:w-40"
            defaultValue={params.get("semester") ?? "all"}
            onChange={(e) => pushParams({ semester: e.target.value })}
          >
            <option value="all">All Semesters</option>
            {uniqueSemesters.map((sem) => (
              <option key={sem} value={sem}>
                {sem}
              </option>
            ))}
          </Select>
        </div>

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
                {filteredStudents.map((student) => (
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
                      <Badge variant={student.hasAccount ? "active" : "pending"}>
                        {student.hasAccount ? "Created" : "No account"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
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
