"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/eclearance/Table";
import { Button } from "@/components/shared/eclearance/Button";
import { Badge } from "@/components/shared/eclearance/Badge";
import type { StudentClearanceData } from "@/types/eclearance";
import { CheckCircle, Clock, Download, XCircle } from "lucide-react";

interface StudentDashboardViewProps {
  data: StudentClearanceData;
}

export function StudentDashboardView({ data }: StudentDashboardViewProps) {
  const { studentInfo, clearanceData, offices } = data;
  const progress = Math.round(
    (clearanceData.cleared / clearanceData.totalOffices) * 100
  );

  return (
    <div className="max-w-[1440px] mx-auto p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">My Clearance</h1>
        <p className="text-muted-foreground">
          {studentInfo.studentId} - {studentInfo.course} {studentInfo.year}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Clearance Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-muted-foreground">
                  {clearanceData.schoolYear} - {clearanceData.semester}
                </span>
                <span className="text-2xl font-semibold">{progress}%</span>
              </div>
              <div className="h-4 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-success transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="text-center">
                <div className="w-12 h-12 bg-success/10 rounded-full flex items-center justify-center mx-auto mb-2">
                  <CheckCircle className="w-6 h-6 text-success" />
                </div>
                <p className="text-2xl font-semibold">{clearanceData.cleared}</p>
                <p className="text-sm text-muted-foreground">Cleared</p>
              </div>
              <div className="text-center">
                <div className="w-12 h-12 bg-pending/10 rounded-full flex items-center justify-center mx-auto mb-2">
                  <Clock className="w-6 h-6 text-pending" />
                </div>
                <p className="text-2xl font-semibold">{clearanceData.pending}</p>
                <p className="text-sm text-muted-foreground">Pending</p>
              </div>
              <div className="text-center">
                <div className="w-12 h-12 bg-error/10 rounded-full flex items-center justify-center mx-auto mb-2">
                  <XCircle className="w-6 h-6 text-error" />
                </div>
                <p className="text-2xl font-semibold">{clearanceData.notCleared}</p>
                <p className="text-sm text-muted-foreground">Not Cleared</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button className="w-full" disabled={progress < 100}>
              <Download className="w-4 h-4" />
              Download Clearance
            </Button>
            {progress < 100 && (
              <p className="text-xs text-center text-muted-foreground">
                Complete all clearances to download
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Office-by-Office Status</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Office</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Remarks</TableHead>
                <TableHead>Date Cleared</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {offices.map((office) => (
                <TableRow key={office.id}>
                  <TableCell className="font-medium">{office.name}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        office.status === "Cleared"
                          ? "cleared"
                          : office.status === "Not Cleared"
                            ? "not-cleared"
                            : "pending"
                      }
                    >
                      {office.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {office.remarks || "-"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {office.clearedDate || "-"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
