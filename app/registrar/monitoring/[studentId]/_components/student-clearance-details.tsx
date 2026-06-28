"use client";

import React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle, AlertCircle, Clock, Calendar, User, Building } from "lucide-react";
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
import { Badge } from "@/components/shared/eclearance/Badge";
import { Button } from "@/components/shared/eclearance/Button";
import { Breadcrumb } from "@/components/shared/eclearance/Breadcrumb";
import type { MonitoringStudent } from "@/types/eclearance";

interface StudentClearanceDetailsProps {
  student: MonitoringStudent;
  schoolYear?: string | null;
  semester?: string | null;
  clearanceType?: string | null;
}

export function StudentClearanceDetails({
  student,
  schoolYear,
  semester,
  clearanceType,
}: StudentClearanceDetailsProps) {
  const router = useRouter();
  const params = useSearchParams();

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "Cleared": return "cleared";
      case "Pending": return "pending";
      case "Not Cleared": return "not-cleared";
      case "Hold": return "hold";
      default: return "pending";
    }
  };

  const getCountersignBadgeVariant = (status?: string) => {
    switch (status) {
      case "countersigned": return "cleared";
      case "pending": return "pending";
      case "not_cleared": return "not-cleared";
      default: return "pending";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Cleared": return "bg-success";
      case "Pending": return "bg-pending";
      case "Not Cleared": return "bg-error";
      case "Hold": return "bg-secondary";
      default: return "bg-muted";
    }
  };

  const progress = Math.round((student.cleared / student.totalOffices) * 100);
  const overallStatus =
    progress === 100
      ? "Completed"
      : student.notCleared > 0
        ? "Issues"
        : "In Progress";

  const goBack = () => {
    const urlParams = new URLSearchParams();
    if (schoolYear) urlParams.set("schoolYear", schoolYear);
    if (semester) urlParams.set("semester", semester);
    if (clearanceType) urlParams.set("clearanceType", clearanceType);
    
    router.push(`/registrar/monitoring?${urlParams.toString()}`);
  };

  return (
    <div className="p-8">
      <Breadcrumb
        items={[
          { label: "Clearance Monitoring", href: `/registrar/monitoring?${new URLSearchParams({
            ...(schoolYear && { schoolYear }),
            ...(semester && { semester }),
            ...(clearanceType && { clearanceType }),
          }).toString()}` },
          { label: `${student.studentId} - ${student.name}` },
        ]}
      />

      <div className="mb-6">
        <Button
          variant="outline"
          onClick={goBack}
          className="mb-4"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Monitoring
        </Button>
        
        <h1 className="font-heading text-2xl font-semibold mb-2">
          Student Clearance Details
        </h1>
        <p className="text-muted-foreground">
          {student.studentId} • {student.name}
        </p>
      </div>

      {/* Student Info */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <User className="w-5 h-5" />
            Student Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Student ID</p>
              <p className="font-medium">{student.studentId}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Name</p>
              <p className="font-medium">{student.name}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Course</p>
              <p className="font-medium">{student.course}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Year</p>
              <p className="font-medium">{student.year}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">School Year</p>
              <p className="font-medium">{student.schoolYear}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Semester</p>
              <p className="font-medium">{student.semester}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Clearance Type</p>
              <p className="font-medium capitalize">{student.clearanceType?.replace(/_/g, " ")}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Campus</p>
              <p className="font-medium">{student.campus}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Progress Summary */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Clearance Progress
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 mb-4">
            <div className="flex-1 h-4 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-success transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="text-2xl font-bold">{progress}%</span>
          </div>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="p-3 bg-success/10 rounded-lg">
              <p className="text-2xl font-bold text-success">{student.cleared}</p>
              <p className="text-sm text-muted-foreground">Cleared</p>
            </div>
            <div className="p-3 bg-pending/10 rounded-lg">
              <p className="text-2xl font-bold text-pending">{student.pending}</p>
              <p className="text-sm text-muted-foreground">Pending</p>
            </div>
            <div className="p-3 bg-error/10 rounded-lg">
              <p className="text-2xl font-bold text-error">{student.notCleared}</p>
              <p className="text-sm text-muted-foreground">Issues</p>
            </div>
          </div>
          <div className="mt-4 text-center">
            <Badge variant={getStatusBadgeVariant(overallStatus)} className="text-sm px-4 py-2">
              {overallStatus}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Office Status Details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Building className="w-5 h-5" />
            Office Status Details
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Office</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date Cleared</TableHead>
                <TableHead>Remarks</TableHead>
                <TableHead>Countersign Status</TableHead>
                <TableHead>Countersigned By</TableHead>
                <TableHead>Countersigned At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {student.officeStatuses.map((os) => (
                <TableRow key={os.officeId}>
                  <TableCell className="font-medium">{os.officeName}</TableCell>
                  <TableCell>
                    <Badge variant={getStatusBadgeVariant(os.status)}>
                      {os.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {os.clearedAt
                      ? new Date(os.clearedAt).toLocaleDateString()
                      : "-"
                    }
                  </TableCell>
                  <TableCell className="max-w-xs truncate">
                    {os.remarks || "-"}
                  </TableCell>
                  <TableCell>
                    {os.countersignStatus ? (
                      <Badge variant={getCountersignBadgeVariant(os.countersignStatus)}>
                        {os.countersignStatus === "countersigned" ? "Countersigned" :
                         os.countersignStatus === "not_cleared" ? "Not Cleared" :
                         "Pending"}
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground text-sm">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {os.countersignedBy || "-"}
                  </TableCell>
                  <TableCell>
                    {os.countersignedAt
                      ? new Date(os.countersignedAt).toLocaleDateString()
                      : "-"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {student.lastUpdated && (
            <div className="mt-4 text-sm text-muted-foreground">
              Last Updated: {new Date(student.lastUpdated).toLocaleString()}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
