"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Search, Check, X, FileText, ArrowLeft } from "lucide-react";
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
import { Badge } from "@/components/shared/eclearance/Badge";
import type { ClearanceCycle } from "@/types/eclearance";
import Link from "next/link";

interface CountersignerStudent {
  id: number;
  studentId: string;
  name: string;
  course: string;
  year: string;
  status: "pending" | "countersigned" | "not_cleared";
  remarks: string;
  officeName: string;
  officeId: number;
  countersignedAt?: string;
  countersignedBy?: string;
}

interface CountersignerDashboardViewProps {
  students: CountersignerStudent[];
  clearance: ClearanceCycle | null;
  activeClearance: ClearanceCycle | null;
  periods: ClearanceCycle[];
  campus: string;
  officeName: string;
  officeClearances: Array<{
    clearanceId: number;
    schoolYear: string;
    semester: string;
    clearanceType: string;
  }>;
  onUpdateCountersignStatus: (
    data: { student_clearance_status_id: number; countersign_status: "pending" | "countersigned" | "not_cleared"; countersign_remarks?: string }
  ) => Promise<void>;
}

export function CountersignerDashboardView({
  students: initialStudents,
  clearance,
  activeClearance,
  periods,
  campus,
  officeName,
  officeClearances,
  onUpdateCountersignStatus,
}: CountersignerDashboardViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [students, setStudents] = useState(initialStudents);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "countersigned">("all");
  const [selectedStudent, setSelectedStudent] = useState<CountersignerStudent | null>(null);
  const [remarks, setRemarks] = useState("");

  useEffect(() => {
    setStudents(initialStudents);
  }, [initialStudents]);

  const filteredStudents = students.filter((student) => {
    const matchesSearch = 
      student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.studentId.includes(searchQuery);
    
    const matchesStatus = 
      filterStatus === "all" || 
      student.status === filterStatus;
    
    return matchesSearch && matchesStatus;
  });

  const pendingCount = students.filter(s => s.status === "pending").length;
  const countersignedCount = students.filter(s => s.status === "countersigned").length;
  const notClearedCount = students.filter(s => s.status === "not_cleared").length;

  const handleCountersign = async (student: CountersignerStudent, status: "countersigned" | "not_cleared") => {
    startTransition(async () => {
      try {
        await onUpdateCountersignStatus({
          student_clearance_status_id: student.id,
          countersign_status: status,
          countersign_remarks: status === "not_cleared" ? remarks : undefined,
        });
        
        // Update local state
        setStudents(prev => prev.map(s => 
          s.id === student.id ? { ...s, status, countersignedAt: new Date().toISOString() } : s
        ));
        setSelectedStudent(null);
        setRemarks("");
      } catch (error) {
        console.error("Failed to update countersign status:", error);
        alert(error instanceof Error ? error.message : "Failed to update status");
      }
    });
  };

  const handleClearanceChange = (clearanceId: number) => {
    const selectedClearance = officeClearances.find(c => c.clearanceId === clearanceId);
    if (selectedClearance) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("clearanceId", clearanceId.toString());
      params.set("schoolYear", selectedClearance.schoolYear);
      params.set("semester", selectedClearance.semester);
      router.push(`?${params.toString()}`);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Breadcrumb Navigation */}
      <nav className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
        <Link href="/office/dashboard" className="hover:text-foreground transition-colors flex items-center gap-1">
          <ArrowLeft className="h-4 w-4" />
          Office Dashboard
        </Link>
        <span>/</span>
        <span className="text-foreground font-medium">Countersigner Dashboard</span>
      </nav>

      <div>
        <h1 className="font-heading text-2xl font-semibold mb-2">Countersigner Dashboard</h1>
        <p className="text-muted-foreground">
          Review and approve student clearances for {officeName} at {campus}
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Pending Review</p>
                <p className="text-2xl font-bold text-[#4b1d8f]">{pendingCount}</p>
              </div>
              <FileText className="w-8 h-8 text-[#4b1d8f]" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Countersigned</p>
                <p className="text-2xl font-bold text-green-600">{countersignedCount}</p>
              </div>
              <Check className="w-8 h-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Not Cleared</p>
                <p className="text-2xl font-bold text-red-600">{notClearedCount}</p>
              </div>
              <X className="w-8 h-8 text-red-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Clearance Selection */}
      {officeClearances.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Select Clearance Period</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2 flex-wrap">
              {officeClearances.map((c) => (
                <Button
                  key={c.clearanceId}
                  variant={clearance?.id === c.clearanceId ? "primary" : "outline"}
                  onClick={() => handleClearanceChange(c.clearanceId)}
                  disabled={isPending}
                >
                  {c.schoolYear} - {c.semester} ({c.clearanceType})
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Students Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <CardTitle>Students Requiring Countersign</CardTitle>
            <div className="flex gap-2">
              <Input
                placeholder="Search by name or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="max-w-xs"
              />
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as "all" | "pending" | "countersigned")}
                className="border rounded px-3 py-2"
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="countersigned">Countersigned</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredStudents.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {students.length === 0 
                ? "No students assigned for countersign review"
                : "No students match your search criteria"}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Year</TableHead>
                    <TableHead>Office</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStudents.map((student) => (
                    <TableRow key={student.id}>
                      <TableCell className="font-mono">{student.studentId}</TableCell>
                      <TableCell className="font-medium">{student.name}</TableCell>
                      <TableCell>{student.course}</TableCell>
                      <TableCell>{student.year}</TableCell>
                      <TableCell>{student.officeName}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            student.status === "countersigned"
                              ? "active"
                              : student.status === "not_cleared"
                              ? "inactive"
                              : "default"
                          }
                        >
                          {student.status === "countersigned"
                            ? "Countersigned"
                            : student.status === "not_cleared"
                            ? "Not Cleared"
                            : "Pending"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {student.status === "pending" && (
                          <div className="flex gap-2 justify-end">
                            <Button
                              size="sm"
                              onClick={() => setSelectedStudent(student)}
                              disabled={isPending}
                            >
                              Review
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Review Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background rounded-lg max-w-md w-full shadow-lg">
            <div className="p-6 space-y-4">
              <div>
                <h3 className="font-semibold text-lg">Review Countersign</h3>
                <p className="text-sm text-muted-foreground">
                  {selectedStudent.name} ({selectedStudent.studentId})
                </p>
              </div>
              
              <div className="space-y-2 text-sm">
                <div><span className="font-medium">Course:</span> {selectedStudent.course}</div>
                <div><span className="font-medium">Year:</span> {selectedStudent.year}</div>
                <div><span className="font-medium">Office:</span> {selectedStudent.officeName}</div>
              </div>

              <div>
                <label className="block text-sm mb-2">Remarks (if not clearing)</label>
                <Input
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Optional remarks for rejection..."
                />
              </div>

              <div className="flex gap-3 justify-end">
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedStudent(null);
                    setRemarks("");
                  }}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => handleCountersign(selectedStudent, "not_cleared")}
                  disabled={isPending}
                >
                  {isPending ? "Processing..." : "Not Cleared"}
                </Button>
                <Button
                  onClick={() => handleCountersign(selectedStudent, "countersigned")}
                  disabled={isPending}
                >
                  {isPending ? "Processing..." : "Countersign"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
