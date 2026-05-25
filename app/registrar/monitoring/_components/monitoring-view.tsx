"use client";

import { useTransition } from "react";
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
import { Badge } from "@/components/shared/eclearance/Badge";
import type { MonitoringStudent } from "@/types/eclearance";

interface MonitoringViewProps {
  students: MonitoringStudent[];
  campus: string;
}

export function MonitoringView({ students, campus }: MonitoringViewProps) {
  const router = useRouter();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const pushSearch = (q: string) => {
    const urlParams = new URLSearchParams(params.toString());
    if (q) urlParams.set("q", q);
    else urlParams.delete("q");
    startTransition(() => {
      router.replace(`/registrar/monitoring?${urlParams.toString()}`, {
        scroll: false,
      });
    });
  };

  return (
    <div className="max-w-[1440px] mx-auto p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">
          Clearance Monitoring
        </h1>
        <p className="text-muted-foreground">
          Student clearance status for <span className="font-medium">{campus}</span>
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-4">
            <CardTitle>Student Clearance Status</CardTitle>
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by Student ID or Name..."
                defaultValue={params.get("q") ?? ""}
                onChange={(e) => pushSearch(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className={isPending ? "opacity-60" : ""}>
          {students.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No students found for this campus.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead className="text-center">Cleared</TableHead>
                  <TableHead className="text-center">Pending</TableHead>
                  <TableHead className="text-center">Not Cleared</TableHead>
                  <TableHead>Overall</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((student) => {
                  const progress = Math.round(
                    (student.cleared / student.totalOffices) * 100
                  );
                  const overallStatus =
                    progress === 100
                      ? "Completed"
                      : student.notCleared > 0
                        ? "Issues"
                        : "In Progress";

                  return (
                    <TableRow key={student.id}>
                      <TableCell className="font-mono font-medium">
                        {student.studentId}
                      </TableCell>
                      <TableCell>{student.name}</TableCell>
                      <TableCell>{student.course}</TableCell>
                      <TableCell>{student.year}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden min-w-[80px]">
                            <div
                              className="h-full bg-success"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                          <span className="text-sm font-mono w-10">
                            {progress}%
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="inline-flex items-center justify-center w-8 h-8 bg-success/10 text-success rounded text-sm font-medium">
                          {student.cleared}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="inline-flex items-center justify-center w-8 h-8 bg-pending/10 text-pending rounded text-sm font-medium">
                          {student.pending}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="inline-flex items-center justify-center w-8 h-8 bg-error/10 text-error rounded text-sm font-medium">
                          {student.notCleared}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            overallStatus === "Completed"
                              ? "cleared"
                              : overallStatus === "Issues"
                                ? "not-cleared"
                                : "pending"
                          }
                        >
                          {overallStatus}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
