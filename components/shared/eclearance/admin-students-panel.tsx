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
import { Pagination } from "@/components/shared/eclearance/Pagination";
import { CAMPUSES, COURSES, USER_STATUSES, YEAR_LEVELS } from "@/lib/constants";
import { getAccountLoginId } from "@/lib/user-account";
import type { AdminUser } from "@/types/eclearance";

interface AdminStudentsPanelProps {
  initialStudents: AdminUser[];
  hideCampus?: boolean;
}

export function AdminStudentsPanel({
  initialStudents,
  hideCampus = false,
}: AdminStudentsPanelProps) {
  const router = useRouter();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [students, setStudents] = useState(initialStudents);
  const [page, setPage] = useState(1);

  const PAGE_SIZE = 5;
  const totalPages = Math.max(1, Math.ceil(students.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedStudents = students.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  useEffect(() => {
    setStudents(initialStudents);
    setPage(1);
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

  return (
    <Card>
      <CardHeader>
        <CardTitle>All Students</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col lg:flex-row gap-4 mb-6">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
                placeholder="Search name or school ID..."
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
            {COURSES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.value}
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
          {!hideCampus && (
            <Select
              className="w-full lg:w-44"
              defaultValue={params.get("campus") ?? "all"}
              onChange={(e) => pushParams({ campus: e.target.value })}
            >
              <option value="all">All Campuses</option>
              {CAMPUSES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
          )}
          <Select
            className="w-full lg:w-36"
            defaultValue={params.get("status") ?? "all"}
            onChange={(e) => pushParams({ status: e.target.value })}
          >
            <option value="all">All Status</option>
            {USER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </div>

        <div className={isPending ? "opacity-60 pointer-events-none" : ""}>
          {students.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No students match your filters.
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
                  {!hideCampus && <TableHead>Campus</TableHead>}
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedStudents.map((student) => (
                  <TableRow key={getAccountLoginId(student)}>
                    <TableCell className="font-mono font-medium">
                      {student.studentId ?? "—"}
                    </TableCell>
                    <TableCell className="font-medium">{student.name}</TableCell>
                    <TableCell>{student.college ?? "—"}</TableCell>
                    <TableCell>{student.course ?? "—"}</TableCell>
                    <TableCell>{student.year ?? "—"}</TableCell>
                    {!hideCampus && <TableCell>{student.campus}</TableCell>}
                    <TableCell>
                      <Badge
                        variant={
                          student.status === "Active" ? "active" : "inactive"
                        }
                      >
                        {student.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          <Pagination
            page={currentPage}
            pageSize={PAGE_SIZE}
            totalItems={students.length}
            onPageChange={setPage}
          />
        </div>
      </CardContent>
    </Card>
  );
}
