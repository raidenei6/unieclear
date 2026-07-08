"use client";

import { useState, useTransition } from "react";
import { Users, Clock, CheckCircle, Check, X, MessageSquare, Flag, Filter, Search } from "lucide-react";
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
import { ConfirmationDialog } from "@/components/shared/eclearance/ConfirmationDialog";

interface AssignedStudent {
  id: number;
  studentId: string;
  name: string;
  course: string;
  year: string;
  statusId: number;
  approvedAt: string | null;
  remarks: string | null;
  executiveFlaggedAt: string | null;
  executiveFlaggedRemarks: string | null;
}

interface ExecutiveBoardDashboardViewProps {
  assignedStudents: AssignedStudent[];
  campus: string;
  hasAssignedStudents: boolean;
}

export function ExecutiveBoardDashboardView({
  assignedStudents,
  campus,
  hasAssignedStudents,
}: ExecutiveBoardDashboardViewProps) {
  const [isPending, startTransition] = useTransition();
  const [selectedStudent, setSelectedStudent] = useState<AssignedStudent | null>(null);
  const [remarks, setRemarks] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "approved">("all");
  const [showBulkApproveModal, setShowBulkApproveModal] = useState(false);
  const [bulkApproveAction, setBulkApproveAction] = useState<"approve" | "unapprove">("approve");
  const [showBulkFlagModal, setShowBulkFlagModal] = useState(false);
  const [bulkFlagAction, setBulkFlagAction] = useState<"flag" | "unflag">("flag");
  const [flagRemarks, setFlagRemarks] = useState("");
  const [modalType, setModalType] = useState<"approve" | "flag" | null>(null);
  const [showRejectConfirm, setShowRejectConfirm] = useState<AssignedStudent | null>(null);
  const [showUnflagConfirm, setShowUnflagConfirm] = useState<AssignedStudent | null>(null);
  const [errorModal, setErrorModal] = useState<{ message: string } | null>(null);
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);
  const [tempSearchQuery, setTempSearchQuery] = useState("");
  const [tempFilterStatus, setTempFilterStatus] = useState<"all" | "pending" | "approved">("all");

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
        setErrorModal({ message: error instanceof Error ? error.message : "Failed to approve student" });
      }
    });
  };

  const handleReject = (student: AssignedStudent) => {
    setShowRejectConfirm(student);
  };

  const handleConfirmReject = () => {
    if (!showRejectConfirm) return;

    startTransition(async () => {
      try {
        await approveStudentClearanceByExecutiveBoard({
          statusId: showRejectConfirm.statusId,
          approved: false,
          remarks: undefined,
        });
        setShowRejectConfirm(null);
        window.location.reload();
      } catch (error) {
        setErrorModal({ message: error instanceof Error ? error.message : "Failed to revoke approval" });
      }
    });
  };

  const handleFlag = (student: AssignedStudent) => {
    setSelectedStudent(student);
    setFlagRemarks(student.executiveFlaggedRemarks || "");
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
        setErrorModal({ message: error instanceof Error ? error.message : "Failed to flag student" });
      }
    });
  };

  const handleUnflag = (student: AssignedStudent) => {
    setShowUnflagConfirm(student);
  };

  const handleConfirmUnflag = () => {
    if (!showUnflagConfirm) return;

    startTransition(async () => {
      try {
        await flagStudentClearanceByExecutiveBoard({
          statusId: showUnflagConfirm.statusId,
          flagged: false,
          remarks: undefined,
        });
        setShowUnflagConfirm(null);
        window.location.reload();
      } catch (error) {
        setErrorModal({ message: error instanceof Error ? error.message : "Failed to remove flag" });
      }
    });
  };

  const handleBulkApprove = () => {
    const hasApprovedStudents = filtered.some(s => s.approvedAt);
    const hasPendingStudents = filtered.some(s => !s.approvedAt);
    
    if (bulkApproveAction === "approve") {
      if (!hasPendingStudents) {
        setErrorModal({ message: "No pending students to approve" });
        return;
      }
    } else {
      if (!hasApprovedStudents) {
        setErrorModal({ message: "No approved students to un-approve" });
        return;
      }
    }
    setShowBulkApproveModal(true);
  };

  const handleConfirmBulkApprove = () => {
    startTransition(async () => {
      try {
        if (bulkApproveAction === "approve") {
          const pendingStudents = filtered.filter((s) => !s.approvedAt);
          await bulkApproveStudentsByExecutiveBoard(pendingStudents.map((s) => s.statusId));
        } else {
          const approvedStudents = filtered.filter((s) => s.approvedAt);
          for (const student of approvedStudents) {
            await approveStudentClearanceByExecutiveBoard({
              statusId: student.statusId,
              approved: false,
              remarks: undefined,
            });
          }
        }
        setShowBulkApproveModal(false);
        window.location.reload();
      } catch (error) {
        setErrorModal({ message: error instanceof Error ? error.message : "Failed to bulk approve students" });
      }
    });
  };

  const handleBulkFlag = () => {
    if (filtered.length === 0) {
      setErrorModal({ message: "No students to flag" });
      return;
    }
    setShowBulkFlagModal(true);
  };

  const handleConfirmBulkFlag = () => {
    startTransition(async () => {
      try {
        if (bulkFlagAction === "flag") {
          await bulkFlagStudentsByExecutiveBoard(
            filtered.map((s) => s.statusId),
            flagRemarks.trim() || undefined
          );
        } else {
          const flaggedStudents = filtered.filter((s) => s.executiveFlaggedAt);
          for (const student of flaggedStudents) {
            await flagStudentClearanceByExecutiveBoard({
              statusId: student.statusId,
              flagged: false,
              remarks: undefined,
            });
          }
        }
        setShowBulkFlagModal(false);
        setFlagRemarks("");
        window.location.reload();
      } catch (error) {
        setErrorModal({ message: error instanceof Error ? error.message : "Failed to bulk flag students" });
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
          <div className="flex items-center justify-between">
            <CardTitle>Assigned Students</CardTitle>
            <div className="flex items-center gap-4">
              <Button
                variant="outline"
                onClick={() => {
                  const hasApprovedStudents = filtered.some(s => s.approvedAt);
                  setBulkApproveAction(hasApprovedStudents ? "unapprove" : "approve");
                  setShowBulkApproveModal(true);
                }}
                disabled={isPending || !hasAssignedStudents}
                title={!hasAssignedStudents ? "You must assign students to the executive board before approving" : undefined}
              >
                {filtered.some(s => s.approvedAt)
                  ? "Un-Approve All"
                  : "Approve All"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  const allFlaggedStudents = filtered.length > 0 && filtered.every(s => s.executiveFlaggedAt);
                  setBulkFlagAction(allFlaggedStudents ? "unflag" : "flag");
                  setShowBulkFlagModal(true);
                }}
                disabled={isPending}
              >
                {filtered.length > 0 && filtered.every(s => s.executiveFlaggedAt)
                  ? "Un-Flag All"
                  : "Flag All"}
              </Button>
              <div className="relative">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShowFilterDropdown(!showFilterDropdown);
                    setTempSearchQuery(searchQuery);
                    setTempFilterStatus(filterStatus);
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
                            placeholder="Search by Student ID or name..."
                            value={tempSearchQuery}
                            onChange={(e) => setTempSearchQuery(e.target.value)}
                            className="pl-10 pr-4 py-2 text-sm border rounded-lg w-full"
                          />
                        </div>
                      </div>

                      {/* Status Filter */}
                      <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1 block">Status</label>
                        <select
                          className="w-full border rounded-lg px-3 py-2 text-sm"
                          value={tempFilterStatus}
                          onChange={(e) => setTempFilterStatus(e.target.value as any)}
                        >
                          <option value="all">All Status</option>
                          <option value="pending">Pending</option>
                          <option value="approved">Approved</option>
                        </select>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex gap-2 pt-2 border-t border-gray-200">
                        <Button
                          size="sm"
                          onClick={() => {
                            setSearchQuery(tempSearchQuery);
                            setFilterStatus(tempFilterStatus);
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
                            setTempFilterStatus("all");
                            setSearchQuery("");
                            setFilterStatus("all");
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
            </div>
          </div>
        </CardHeader>
        <CardContent>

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
                        {!student.executiveFlaggedAt ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleFlag(student)}
                            disabled={isPending || !!student.approvedAt}
                            className="p-2 text-orange-600 hover:bg-orange-50 rounded-full"
                            title={student.approvedAt ? "Cannot flag approved students" : "Flag student"}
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
              <CardTitle>
                {bulkApproveAction === "approve" ? "Approve All Students" : "Un-Approve All Students"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  {bulkApproveAction === "approve"
                    ? `Are you sure you want to approve all ${filtered.filter((s) => !s.approvedAt).length} pending students?`
                    : `Are you sure you want to revoke approval for ${filtered.filter((s) => s.approvedAt).length} students?`}
                </p>
                <div className="flex gap-3 pt-4">
                  <Button
                    onClick={handleConfirmBulkApprove}
                    disabled={isPending}
                    className="flex-1"
                  >
                    {isPending
                      ? (bulkApproveAction === "approve" ? "Approving..." : "Un-Approving...")
                      : "Confirm"}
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
              <CardTitle>
                {bulkFlagAction === "flag" ? "Flag All Students" : "Un-Flag All Students"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  {bulkFlagAction === "flag"
                    ? `Are you sure you want to flag all ${filtered.length} students?`
                    : `Are you sure you want to remove flags from ${filtered.filter((s) => s.executiveFlaggedAt).length} students?`}
                </p>
                {bulkFlagAction === "flag" && (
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
                )}
                <div className="flex gap-3 pt-4">
                  <Button
                    onClick={handleConfirmBulkFlag}
                    disabled={isPending}
                    className="flex-1"
                  >
                    {isPending
                      ? (bulkFlagAction === "flag" ? "Flagging..." : "Un-Flagging...")
                      : "Confirm"}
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

      {/* Reject Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={!!showRejectConfirm}
        onClose={() => setShowRejectConfirm(null)}
        onConfirm={handleConfirmReject}
        title="Revoke Approval"
        message={`Are you sure you want to revoke approval for ${showRejectConfirm?.name}?`}
        confirmText="Revoke"
        variant="destructive"
        isSubmitting={isPending}
      />

      {/* Unflag Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={!!showUnflagConfirm}
        onClose={() => setShowUnflagConfirm(null)}
        onConfirm={handleConfirmUnflag}
        title="Remove Flag"
        message={`Are you sure you want to remove the flag for ${showUnflagConfirm?.name}?`}
        confirmText="Remove Flag"
        variant="destructive"
        isSubmitting={isPending}
      />

      {/* Error Modal */}
      {errorModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full">
            <CardHeader>
              <CardTitle>
                {errorModal.message.includes("flagged") ? "Message" : "Error"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">{errorModal.message}</p>
                <div className="flex gap-3 pt-4">
                  <Button
                    onClick={() => setErrorModal(null)}
                    className="flex-1"
                  >
                    OK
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
