"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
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
import { Badge } from "@/components/shared/eclearance/Badge";
import { COURSES, YEAR_LEVELS } from "@/lib/constants";
import type { StudentRosterEntry } from "@/types/eclearance";

interface AdminStudentsRosterPanelProps {
  initialStudents: StudentRosterEntry[];
}

export function AdminStudentsRosterPanel({
  initialStudents,
}: AdminStudentsRosterPanelProps) {
  const router = useRouter();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [students, setStudents] = useState(initialStudents);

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

  const uniqueCourses = [
    ...new Set(students.map((s) => s.course).filter(Boolean)),
  ].sort();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Uploaded Students</CardTitle>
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
        </div>

        <div className={isPending ? "opacity-60 pointer-events-none" : ""}>
          {students.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No students uploaded yet. Paste your campus roster above.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>School ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>College</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead>Login Account</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((student) => (
                  <TableRow key={student.schoolId}>
                    <TableCell className="font-mono font-medium">
                      {student.schoolId}
                    </TableCell>
                    <TableCell className="font-medium">
                      {student.lastName}, {student.firstName}
                    </TableCell>
                    <TableCell>{student.college}</TableCell>
                    <TableCell>{student.course}</TableCell>
                    <TableCell>{student.yearLevel}</TableCell>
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
      </CardContent>
    </Card>
  );
}
