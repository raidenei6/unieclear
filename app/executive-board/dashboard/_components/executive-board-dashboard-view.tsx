"use client";

import { useState, useTransition } from "react";
import { Users, Clock, CheckCircle, Check, X, MessageSquare, Flag } from "lucide-react";
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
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
import { approveStudentClearanceByExecutiveBoard, flagStudentClearanceByExecutiveBoard, bulkApproveStudentsByExecutiveBoard, bulkFlagStudentsByExecutiveBoard } from "@/lib/actions/executive-board-approval-actions";

interface AssignedStudent {
  id: number;
  studentId: string;
  name: string;
  course: string;
  year: string;
  statusId: number;
  approvedAt: string | null;
  remarks: string | null;
  flaggedAt: string | null;
  flaggedRemarks: string | null;
}

interface ExecutiveBoardDashboardViewProps {
  assignedStudents: AssignedStudent[];
  campus: string;
}

export function ExecutiveBoardDashboardView({
  assignedStudents,
  campus,
}: ExecutiveBoardDashboardViewProps) {
  const [isPending, startTransition] = useTransition();
  const [selectedStudent, setSelectedStudent] = useState<AssignedStudent | null>(null);
  const [remarks, setRemarks] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "approved">("all");
  const [showBulkApproveModal, setShowBulkApproveModal] = useState(false);
  const [showBulkFlagModal, setShowBulkFlagModal] = useState(false);
  const [flagRemarks, setFlagRemarks] = useState("");
  const [modalType, setModalType] = useState<"approve" | "flag" | null>(null);

  const totalStudents = assignedStudents.length;
  const pendingStudents = assignedStudents.filter((s) => !s.approvedAt).length;
  const approvedStudents = assignedStudents.filter((s) => s.approvedAt).length;

  const filtered = assignedStudents.filter(
    (s) =>
      (s.studentId.includes(searchQuery) ||
      s.name.toLowerCase().includes(searchQuery.toLowerCase())) &&
      (filterStatus === "all" ||
       (filterStatus === "pending" && !s.approvedAt) ||
       (filterStatus === "approved" && s.approvedAt))
  );

  const handleApprove = (student: AssignedStudent) => {
    setSelectedStudent(student);
    setRemarks(student.remarks || "");
    setModalType("approve");
  };

  const handleSaveApproval = () => {
    if (!selectedStudent) return;

    startTransition(async () => {
      try {
        await approveStudentClearanceByExecutiveBoard({
          statusId: selectedStudent.statusId,
          approved: true,
          remarks: remarks.trim() || undefined,
        });
        setSelectedStudent(null);
        setRemarks("");
        setModalType(null);
        window.location.reload();
      } catch (error) {
        alert(error instanceof Error ? error.message : "Failed to approve student");
      }
    });
  };

  const handleReject = (student: AssignedStudent) => {
    if (!confirm("Are you sure you want to revoke approval for this student?")) return;

    startTransition(async () => {
      try {
        await approveStudentClearanceByExecutiveBoard({
          statusId: student.statusId,
          approved: false,
          remarks: undefined,
        });
        window.location.reload();
      } catch (error) {
        alert(error instanceof Error ? error.message : "Failed to revoke approval");
      }
    });
  };

  const handleFlag = (student: AssignedStudent) => {
    setSelectedStudent(student);
    setFlagRemarks(student.flaggedRemarks || "");
    setModalType("flag");
  };

  const handleSaveFlag = () => {
    if (!selectedStudent) return;

    startTransition(async () => {
      try {
        await flagStudentClearanceByExecutiveBoard({
          statusId: selectedStudent.statusId,
          flagged: true,
          remarks: flagRemarks.trim() || undefined,
        });
        setSelectedStudent(null);
        setFlagRemarks("");
        setModalType(null);
        window.location.reload();
      } catch (error) {
        alert(error instanceof Error ? error.message : "Failed to flag student");
      }
    });
  };

  const handleUnflag = (student: AssignedStudent) => {
    if (!confirm("Are you sure you want to remove the flag for this student?")) return;

    startTransition(async () => {
      try {
        await flagStudentClearanceByExecutiveBoard({
          statusId: student.statusId,
          flagged: false,
          remarks: undefined,
        });
        window.location.reload();
      } catch (error) {
        alert(error instanceof Error ? error.message : "Failed to remove flag");
      }
    });
  };

  const handleBulkApprove = () => {
    const pendingStudents = filtered.filter((s) => !s.approvedAt);
    if (pendingStudents.length === 0) {
      alert("No pending students to approve");
      return;
    }
    if (!confirm(`Are you sure you want to approve all ${pendingStudents.length} pending students?`)) return;

    startTransition(async () => {
      try {
        await bulkApproveStudentsByExecutiveBoard(pendingStudents.map((s) => s.statusId));
        setShowBulkApproveModal(false);
        window.location.reload();
      } catch (error) {
        alert(error instanceof Error ? error.message : "Failed to bulk approve students");
      }
    });
  };

  const handleBulkFlag = () => {
    if (filtered.length === 0) {
      alert("No students to flag");
      return;
    }
    if (!confirm(`Are you sure you want to flag all ${filtered.length} students?`)) return;

    startTransition(async () => {
      try {
        await bulkFlagStudentsByExecutiveBoard(filtered.map((s) => s.statusId), flagRemarks.trim() || undefined);
        setShowBulkFlagModal(false);
        setFlagRemarks("");
        window.location.reload();
      } catch (error) {
        alert(error instanceof Error ? error.message : "Failed to bulk flag students");
      }
    });
  };

  return (
    <div className="p-6">
      <h2 className="font-heading text-2xl font-semibold mb-6">Dashboard</h2>

      {/* Statistics Cards */}
      <div className="grid gap-6 md:grid-cols-3 mb-8">
        <div className="bg-card border rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <Users className="w-6 h-6 text-blue-600" />
            </div>
            <span className="text-3xl font-bold">{totalStudents}</span>
          </div>
          <p className="text-sm font-medium text-muted-foreground">Total Students</p>
        </div>

        <div className="bg-card border rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center">
              <Clock className="w-6 h-6 text-yellow-600" />
            </div>
            <span className="text-3xl font-bold">{pendingStudents}</span>
          </div>
          <p className="text-sm font-medium text-muted-foreground">Pending Approvals</p>
        </div>

        <div className="bg-card border rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <CheckCircle className="w-6 h-6 text-green-600" />
            </div>
            <span className="text-3xl font-bold">{approvedStudents}</span>
          </div>
          <p className="text-sm font-medium text-muted-foreground">Approved Students</p>
        </div>
      </div>

      {/* Assigned Students Table */}
      <Card>
        <CardHeader>
          <CardTitle>Assigned Students</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex items-center gap-4">
            <div className="relative w-64">
              <Input
                placeholder="Search by Student ID or name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-4"
              />
            </div>
            <select
              className="border rounded-lg px-4 py-2"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as any)}
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
            </select>
            <Button
              variant="outline"
              onClick={() => setShowBulkApproveModal(true)}
              disabled={isPending}
            >
              Approve All
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowBulkFlagModal(true)}
              disabled={isPending}
            >
              Flag All
            </Button>
          </div>

          {filtered.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">
                {assignedStudents.length === 0
                  ? "No students assigned to you yet"
                  : "No students match your search"}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((student) => (
                  <TableRow key={student.id}>
                    <TableCell className="font-medium">{student.studentId}</TableCell>
                    <TableCell className="font-bold">{student.name}</TableCell>
                    <TableCell>{student.course}</TableCell>
                    <TableCell>{student.year}</TableCell>
                    <TableCell>
                      {student.approvedAt ? (
                        <span className="px-2 py-1 rounded-full text-xs bg-green-100 text-green-700">
                          Approved
                        </span>
                      ) : (
                        <span className="px-2 py-1 rounded-full text-xs bg-yellow-100 text-yellow-700">
                          Pending
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        {!student.approvedAt ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleApprove(student)}
                            disabled={isPending}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-full"
                            title="Approve student"
                          >
                            <Check className="h-5 w-5" />
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleReject(student)}
                            disabled={isPending}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-full"
                            title="Un-approve student"
                          >
                            <X className="h-5 w-5" />
                          </Button>
                        )}
                        {!student.flaggedAt ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleFlag(student)}
                            disabled={isPending}
                            className="p-2 text-orange-600 hover:bg-orange-50 rounded-full"
                            title="Flag student"
                          >
                            <Flag className="h-5 w-5" />
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleUnflag(student)}
                            disabled={isPending}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-full"
                            title="Remove flag"
                          >
                            <Flag className="h-5 w-5 fill-current" />
                          </Button>
                        )}
                        {student.remarks && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedStudent(student);
                              setRemarks(student.remarks || "");
                            }}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-full"
                            title="View remarks"
                          >
                            <MessageSquare className="h-5 w-5" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Approval Modal */}
      {selectedStudent && modalType === "approve" && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full">
            <CardHeader>
              <CardTitle>
                {selectedStudent.approvedAt ? "View Remarks" : "Approve Student"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">Student</p>
                  <p className="font-semibold">{selectedStudent.name}</p>
                  <p className="text-sm text-muted-foreground">{selectedStudent.studentId}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Remarks {selectedStudent.approvedAt ? "" : "(Optional)"}
                  </label>
                  <textarea
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Add any notes about this approval..."
                    className="w-full border rounded-lg p-3 min-h-[100px]"
                    disabled={!!selectedStudent.approvedAt}
                  />
                </div>
                <div className="flex gap-3 pt-4">
                  {!selectedStudent.approvedAt && (
                    <Button
                      onClick={handleSaveApproval}
                      disabled={isPending}
                      className="flex-1"
                    >
                      {isPending ? "Approving..." : "Approve"}
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSelectedStudent(null);
                      setRemarks("");
                      setModalType(null);
                    }}
                    className="flex-1"
                  >
                    Close
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Flag Modal */}
      {selectedStudent && modalType === "flag" && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full">
            <CardHeader>
              <CardTitle>Flag Student</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">Student</p>
                  <p className="font-semibold">{selectedStudent.name}</p>
                  <p className="text-sm text-muted-foreground">{selectedStudent.studentId}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Flag Remarks (Optional)
                  </label>
                  <textarea
                    value={flagRemarks}
                    onChange={(e) => setFlagRemarks(e.target.value)}
                    placeholder="Add any notes about this flag..."
                    className="w-full border rounded-lg p-3 min-h-[100px]"
                  />
                </div>
                <div className="flex gap-3 pt-4">
                  <Button
                    onClick={handleSaveFlag}
                    disabled={isPending}
                    className="flex-1"
                  >
                    {isPending ? "Flagging..." : "Flag Student"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSelectedStudent(null);
                      setFlagRemarks("");
                      setModalType(null);
                    }}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Bulk Approve Modal */}
      {showBulkApproveModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full">
            <CardHeader>
              <CardTitle>Approve All Students</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Are you sure you want to approve all {filtered.filter((s) => !s.approvedAt).length} pending students?
                </p>
                <div className="flex gap-3 pt-4">
                  <Button
                    onClick={handleBulkApprove}
                    disabled={isPending}
                    className="flex-1"
                  >
                    {isPending ? "Approving..." : "Confirm"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setShowBulkApproveModal(false)}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Bulk Flag Modal */}
      {showBulkFlagModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full">
            <CardHeader>
              <CardTitle>Flag All Students</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Are you sure you want to flag all {filtered.length} students?
                </p>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Flag Remarks (Optional)
                  </label>
                  <textarea
                    value={flagRemarks}
                    onChange={(e) => setFlagRemarks(e.target.value)}
                    placeholder="Add any notes about this flag..."
                    className="w-full border rounded-lg p-3 min-h-[100px]"
                  />
                </div>
                <div className="flex gap-3 pt-4">
                  <Button
                    onClick={handleBulkFlag}
                    disabled={isPending}
                    className="flex-1"
                  >
                    {isPending ? "Flagging..." : "Confirm"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowBulkFlagModal(false);
                      setFlagRemarks("");
                    }}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
