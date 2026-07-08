"use client";

import { useState, useTransition } from "react";
import { Users, Clock, CheckCircle, Check, X, MessageSquare, Flag, Filter, Search } from "lucide-react";
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
import { Select } from "@/components/shared/eclearance/Select";
import { ConfirmationDialog } from "@/components/shared/eclearance/ConfirmationDialog";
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
import { approveStudentClearance, assignToExecutiveBoard, bulkAssignToExecutiveBoard, flagStudentClearance, bulkFlagStudents } from "@/lib/actions/office-sub-user-approval-actions";
import { approveStudentBySubUser, revokeStudentBySubUser } from "@/lib/actions/sub-user-approval-actions";
import { createGovernorByPresident } from "@/lib/actions/office-user-actions";

interface AssignedStudent {
  id: number;
  studentId: string;
  name: string;
  course: string;
  year: string;
  statusId: number;
  approvedAt: string | null;
  remarks: string | null;
  executiveBoardAssignedAt: string | null;
  executiveBoardApprovedAt: string | null;
  executiveBoardApprovalRemarks: string | null;
  assignmentId: number | null;
  flaggedAt: string | null;
  flaggedRemarks: string | null;
  executiveFlaggedAt: string | null;
}

interface SubUserDashboardViewProps {
  assignedStudents: AssignedStudent[];
  campus: string;
  positions: Array<{
    id: number;
    positionKey: string;
    title: string;
    isActive: boolean;
    sortOrder: number;
  }>;
  departments?: Array<{
    id: number;
    departmentKey: string;
    title: string;
    isActive: boolean;
    sortOrder: number;
  }>;
  session?: {
    subUserId: number;
    campus: string;
    officeKey: string;
  };
  executiveBoardMembers?: Array<{
    id: number;
    position: string;
    name: string;
    email: string;
    ismisId: string;
    isActive: boolean;
    organization?: string;
    department?: string;
  }>;
}

export function SubUserDashboardView({
  assignedStudents,
  campus,
  positions,
  departments,
  session,
  executiveBoardMembers,
}: SubUserDashboardViewProps) {
  const [isPending, startTransition] = useTransition();
  const [selectedStudent, setSelectedStudent] = useState<AssignedStudent | null>(null);
  const [remarks, setRemarks] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "approved">("all");
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);
  const [tempFilterStatus, setTempFilterStatus] = useState<"all" | "pending" | "approved">("all");
  const [approvingStudentId, setApprovingStudentId] = useState<number | null>(null);
  const [showBulkAssignModal, setShowBulkAssignModal] = useState(false);
  const [bulkAssignAction, setBulkAssignAction] = useState<"assign" | "unassign">("assign");
  const [showBulkApproveModal, setShowBulkApproveModal] = useState(false);
  const [bulkApproveAction, setBulkApproveAction] = useState<"approve" | "unapprove">("approve");
  const [showRejectConfirm, setShowRejectConfirm] = useState<AssignedStudent | null>(null);
  const [showFlagModal, setShowFlagModal] = useState<AssignedStudent | null>(null);
  const [flagRemarks, setFlagRemarks] = useState("");
  const [showBulkFlagModal, setShowBulkFlagModal] = useState(false);
  const [bulkFlagAction, setBulkFlagAction] = useState<"flag" | "unflag">("flag");
  const [bulkFlagRemarks, setBulkFlagRemarks] = useState("");
  const [executiveDetails, setExecutiveDetails] = useState({
    boardMemberId: "",
  });
  const [executiveDetailsErrors, setExecutiveDetailsErrors] = useState<Record<string, string>>({});
  const [showAssignGovernorModal, setShowAssignGovernorModal] = useState(false);
  const [governorDetails, setGovernorDetails] = useState({
    firstName: "",
    lastName: "",
    middleName: "",
    email: "",
    ismisId: "",
    course: "",
  });
  const [governorDetailsErrors, setGovernorDetailsErrors] = useState<Record<string, string>>({});
  const [errorModal, setErrorModal] = useState<{ message: string } | null>(null);
  const [successModal, setSuccessModal] = useState<{ message: string } | null>(null);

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
  };

  const handleSaveApproval = () => {
    if (!selectedStudent) return;

    setApprovingStudentId(selectedStudent.id);
    startTransition(async () => {
      try {
        // Use new multi-level approval action if assignmentId exists (student_government)
        if (selectedStudent.assignmentId) {
          await approveStudentBySubUser(selectedStudent.assignmentId, remarks.trim() || undefined);
        } else {
          // Use legacy single assignment action for other offices
          await approveStudentClearance({
            statusId: selectedStudent.statusId,
            approved: true,
            remarks: remarks.trim() || undefined,
          });
        }
        setSelectedStudent(null);
        setRemarks("");
        setApprovingStudentId(null);
        window.location.reload();
      } catch (error) {
        setApprovingStudentId(null);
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
        await approveStudentClearance({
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
    setShowFlagModal(student);
    setFlagRemarks(student.flaggedRemarks || "");
  };

  const handleSaveFlag = () => {
    if (!showFlagModal) return;

    startTransition(async () => {
      try {
        await flagStudentClearance({
          statusId: showFlagModal.statusId,
          flagged: !showFlagModal.flaggedAt, // Toggle flag
          remarks: flagRemarks.trim() || undefined,
        });
        setShowFlagModal(null);
        setFlagRemarks("");
        window.location.reload();
      } catch (error) {
        setErrorModal({ message: error instanceof Error ? error.message : "Failed to update flag" });
      }
    });
  };

  const handleBulkFlag = () => {
    startTransition(async () => {
      try {
        const statusIds = filtered.map(s => s.statusId);
        await bulkFlagStudents({
          statusIds,
          flagged: bulkFlagAction === "flag",
          remarks: bulkFlagRemarks.trim() || undefined,
        });
        setShowBulkFlagModal(false);
        setBulkFlagRemarks("");
        window.location.reload();
      } catch (error) {
        setErrorModal({ message: error instanceof Error ? error.message : "Failed to flag students" });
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
              <div className="flex items-center gap-3">
              {/* Hide Assign to Executive Board for Student Government only */}
              {!(session?.officeKey?.toLowerCase()?.includes("government") || session?.officeKey?.toLowerCase() === "ssg") && (
                <Button
                  variant="outline"
                  onClick={() => {
                    // Determine if we should assign or unassign based on filtered students
                    const hasAssignedStudents = filtered.some(s => s.executiveBoardAssignedAt);
                    setBulkAssignAction(hasAssignedStudents ? "unassign" : "assign");
                    setShowBulkAssignModal(true);
                  }}
                >
                  {filtered.some(s => s.executiveBoardAssignedAt)
                    ? "Un-Assign Executive"
                    : "Assign Executive"}
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => {
                  // Determine if we should approve or unapprove based on filtered students
                  const hasApprovedStudents = filtered.some(s => s.approvedAt);
                  setBulkApproveAction(hasApprovedStudents ? "unapprove" : "approve");
                  setShowBulkApproveModal(true);
                }}
                disabled={isPending || filtered.some(s => s.executiveBoardAssignedAt && !s.executiveBoardApprovedAt)}
                title={filtered.some(s => s.executiveBoardAssignedAt && !s.executiveBoardApprovedAt)
                  ? "Cannot approve: Executive Board must approve first"
                  : undefined}
              >
                {filtered.some(s => s.approvedAt)
                  ? "Un-Approve All"
                  : "Approve All"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  // Determine if we should flag or unflag based on filtered students
                  const hasFlaggedStudents = filtered.some(s => s.flaggedAt);
                  setBulkFlagAction(hasFlaggedStudents ? "unflag" : "flag");
                  setBulkFlagRemarks("");
                  setShowBulkFlagModal(true);
                }}
                disabled={isPending}
              >
                {filtered.some(s => s.flaggedAt)
                  ? "Unflag All"
                  : "Flag All"}
              </Button>
              {/* Show Assign Governor button only for Student Government */}
              {session?.officeKey?.toLowerCase()?.includes("government") || session?.officeKey?.toLowerCase() === "ssg" ? (
                <Button
                  variant="outline"
                  onClick={() => setShowAssignGovernorModal(true)}
                >
                  Assign Governor
                </Button>
              ) : null}
              </div>
              <div className="relative">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShowFilterDropdown(!showFilterDropdown);
                    setTempFilterStatus(filterStatus);
                  }}
                  className="px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 border border-gray-300 rounded-lg flex items-center gap-2"
                >
                  <Filter className="w-4 h-4" />
                  Filters
                </Button>
                {showFilterDropdown && (
                  <div className="absolute top-full right-0 mt-2 bg-white border border-gray-200 rounded-lg shadow-lg z-[9999] p-4 min-w-[300px] max-w-[calc(100vw-2rem)]">
                  <div className="space-y-4">
                    {/* Search Bar */}
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1 block">Search</label>
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <Input
                          placeholder="Search by Student ID or name..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-10 pr-4 py-2 text-sm border rounded-lg w-full"
                          disabled={assignedStudents.length === 0}
                        />
                      </div>
                    </div>

                    {/* Status Section */}
                    <div className="pt-2 border-t border-gray-200">
                      <label className="text-xs font-medium text-muted-foreground mb-2 block">Status</label>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setTempFilterStatus("all")}
                          className={`px-3 py-2 text-sm rounded-md transition-colors ${
                            tempFilterStatus === "all" ? "bg-[#4b1d8f] text-white" : "hover:bg-gray-100 text-gray-700 border border-gray-300"
                          }`}
                        >
                          All Status
                        </button>
                        <button
                          onClick={() => setTempFilterStatus("pending")}
                          className={`px-3 py-2 text-sm rounded-md transition-colors ${
                            tempFilterStatus === "pending" ? "bg-[#4b1d8f] text-white" : "hover:bg-gray-100 text-gray-700 border border-gray-300"
                          }`}
                        >
                          Pending
                        </button>
                        <button
                          onClick={() => setTempFilterStatus("approved")}
                          className={`px-3 py-2 text-sm rounded-md transition-colors ${
                            tempFilterStatus === "approved" ? "bg-[#4b1d8f] text-white" : "hover:bg-gray-100 text-gray-700 border border-gray-300"
                          }`}
                        >
                          Approved
                        </button>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2 pt-2 border-t border-gray-200">
                      <Button
                        size="sm"
                        onClick={() => {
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
                  <TableHead>Exec Board</TableHead>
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
                      {student.executiveBoardAssignedAt ? (
                        student.executiveBoardApprovedAt ? (
                          <span className="px-2 py-1 rounded-full text-xs bg-green-100 text-green-700">
                            Approved
                          </span>
                        ) : (
                          <span className="px-2 py-1 rounded-full text-xs bg-yellow-100 text-yellow-700">
                            Pending
                          </span>
                        )
                      ) : (
                        <span className="px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-600">
                            Not Assigned
                        </span>
                      )}
                    </TableCell>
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
                            disabled={isPending || Boolean(student.executiveBoardAssignedAt && !student.executiveBoardApprovedAt) || approvingStudentId === student.id}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-full"
                            title={
                              student.executiveBoardAssignedAt && !student.executiveBoardApprovedAt
                                ? "Cannot approve: Executive Board must approve first"
                                : "Approve student"
                            }
                          >
                            {approvingStudentId === student.id ? (
                              <div className="w-5 h-5 border-2 border-green-600 border-t-transparent rounded-full animate-spin"></div>
                            ) : (
                              <Check className="h-5 w-5" />
                            )}
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleReject(student)}
                            disabled={isPending}
                            className="p-2 text-gray-600 hover:bg-gray-50 rounded-full"
                            title="Revoke approval"
                          >
                            <X className="h-5 w-5" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleFlag(student)}
                          disabled={isPending || !!student.approvedAt}
                          className={`p-2 rounded-full ${student.flaggedAt ? 'text-red-600 hover:bg-red-50' : 'text-gray-600 hover:bg-gray-50'}`}
                          title={student.approvedAt ? "Cannot flag approved students" : (student.flaggedAt ? "View/Update flag" : "Flag student")}
                        >
                          <Flag className="h-5 w-5" />
                        </Button>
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
      {selectedStudent && (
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

      {/* Bulk Approve/Unapprove Modal */}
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
                <div>
                  <p className="text-sm text-muted-foreground">
                    {bulkApproveAction === "approve"
                      ? `This will approve ${filtered.length} student(s).`
                      : `This will revoke approval for ${filtered.length} student(s).`}
                  </p>
                </div>
                <div className="flex gap-3 pt-4">
                  <Button
                    onClick={() => {
                      startTransition(async () => {
                        try {
                          let skippedCount = 0;
                          for (const student of filtered) {
                            // Skip flagged students during bulk approve
                            if (bulkApproveAction === "approve" && (student.flaggedAt || student.executiveFlaggedAt)) {
                              skippedCount++;
                              continue;
                            }
                            if (student.assignmentId) {
                              if (bulkApproveAction === "approve") {
                                await approveStudentBySubUser(student.assignmentId, "");
                              } else {
                                await revokeStudentBySubUser(student.assignmentId);
                              }
                            } else {
                              await approveStudentClearance({
                                statusId: student.statusId,
                                approved: bulkApproveAction === "approve",
                                remarks: undefined,
                              });
                            }
                          }
                          setShowBulkApproveModal(false);
                          window.location.reload();
                        } catch (error) {
                          setErrorModal({ message: error instanceof Error ? error.message : `Failed to ${bulkApproveAction} students` });
                        }
                      });
                    }}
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
                    disabled={isPending}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Bulk Assign to Executive Board Modal */}
      {showBulkAssignModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <CardHeader>
              <CardTitle>
                {bulkAssignAction === "assign" ? "Assign Executive" : "Un-Assign Executive"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">
                    {bulkAssignAction === "assign"
                      ? `This will assign ${filtered.length} student(s) to the Executive Board for review.`
                      : `This will un-assign ${filtered.length} student(s) from the Executive Board.`
                    }
                  </p>
                  <p className="text-sm text-muted-foreground mt-2">
                    {bulkAssignAction === "assign"
                      ? "The Executive Board will need to approve these students before you can approve their clearance."
                      : "These students will no longer require Executive Board approval."
                    }
                  </p>
                </div>

                {bulkAssignAction === "assign" && (
                  <div className="border-t pt-4 mt-4">
                    <h3 className="font-semibold mb-3">Select Executive Board Member</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Select an executive board member who will review these students.
                    </p>
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Executive Board Member <span className="text-destructive">*</span>
                      </label>
                      <Select
                        value={executiveDetails.boardMemberId}
                        onChange={(e) => setExecutiveDetails({ ...executiveDetails, boardMemberId: e.target.value })}
                        className={executiveDetailsErrors.boardMemberId ? "border-destructive" : ""}
                      >
                        <option value="">Select executive board member</option>
                        {executiveBoardMembers?.filter(m => m.isActive).map((member) => (
                          <option key={member.id} value={String(member.id)}>
                            {member.position} - {member.name} ({member.organization || 'N/A'}{member.department ? ` - ${member.department}` : ''})
                          </option>
                        ))}
                      </Select>
                      {executiveDetailsErrors.boardMemberId && (
                        <p className="text-sm text-destructive mt-1">{executiveDetailsErrors.boardMemberId}</p>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex gap-3 pt-4">
                  <Button
                    onClick={() => {
                      if (bulkAssignAction === "assign") {
                        // Validate executive details
                        const errors: Record<string, string> = {};
                        if (!executiveDetails.boardMemberId.trim()) errors.boardMemberId = "Executive board member is required";

                        if (Object.keys(errors).length > 0) {
                          setExecutiveDetailsErrors(errors);
                          return;
                        }

                        setExecutiveDetailsErrors({});
                      }

                      startTransition(async () => {
                        try {
                          if (bulkAssignAction === "assign") {
                            // Use bulk assign for better performance
                            await bulkAssignToExecutiveBoard({
                              statusIds: filtered.map(s => s.statusId),
                              assign: true,
                              executiveDetails: executiveDetails,
                            });
                          } else {
                            // Use bulk unassign - no executive details needed
                            await bulkAssignToExecutiveBoard({
                              statusIds: filtered.map(s => s.statusId),
                              assign: false,
                            });
                          }
                          setShowBulkAssignModal(false);
                          setExecutiveDetails({
                            boardMemberId: "",
                          });
                          setSuccessModal({
                            message: bulkAssignAction === "assign"
                              ? `Successfully assigned ${filtered.length} student(s) to Executive Board`
                              : `Successfully un-assigned ${filtered.length} student(s) from Executive Board`
                          });
                          window.location.reload();
                        } catch (error) {
                          setErrorModal({ message: error instanceof Error ? error.message : `Failed to ${bulkAssignAction} students to Executive Board` });
                        }
                      });
                    }}
                    disabled={isPending}
                    className="flex-1"
                  >
                    {isPending
                      ? (bulkAssignAction === "assign" ? "Assigning..." : "Un-Assigning...")
                      : "Confirm"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowBulkAssignModal(false);
                      setExecutiveDetails({
                        boardMemberId: "",
                      });
                      setExecutiveDetailsErrors({});
                    }}
                    className="flex-1"
                    disabled={isPending}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Assign Governor Modal */}
      {showAssignGovernorModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle>Assign Governor</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    First Name <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={governorDetails.firstName}
                    onChange={(e) => setGovernorDetails({ ...governorDetails, firstName: e.target.value })}
                    placeholder="Enter first name"
                    style={{ textTransform: 'capitalize' }}
                    className={governorDetailsErrors.firstName ? "border-destructive" : ""}
                  />
                  {governorDetailsErrors.firstName && (
                    <p className="text-sm text-destructive mt-1">{governorDetailsErrors.firstName}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Last Name <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={governorDetails.lastName}
                    onChange={(e) => setGovernorDetails({ ...governorDetails, lastName: e.target.value })}
                    placeholder="Enter last name"
                    style={{ textTransform: 'capitalize' }}
                    className={governorDetailsErrors.lastName ? "border-destructive" : ""}
                  />
                  {governorDetailsErrors.lastName && (
                    <p className="text-sm text-destructive mt-1">{governorDetailsErrors.lastName}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Middle Name (Optional)
                  </label>
                  <Input
                    value={governorDetails.middleName}
                    onChange={(e) => setGovernorDetails({ ...governorDetails, middleName: e.target.value })}
                    placeholder="Enter middle name"
                    style={{ textTransform: 'capitalize' }}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Email <span className="text-destructive">*</span>
                  </label>
                  <Input
                    type="email"
                    value={governorDetails.email}
                    onChange={(e) => setGovernorDetails({ ...governorDetails, email: e.target.value })}
                    placeholder="Enter email address"
                    className={governorDetailsErrors.email ? "border-destructive" : ""}
                  />
                  {governorDetailsErrors.email && (
                    <p className="text-sm text-destructive mt-1">{governorDetailsErrors.email}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    ISMIS ID <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={governorDetails.ismisId}
                    onChange={(e) => setGovernorDetails({ ...governorDetails, ismisId: e.target.value })}
                    placeholder="Enter ISMIS ID"
                    className={governorDetailsErrors.ismisId ? "border-destructive" : ""}
                  />
                  {governorDetailsErrors.ismisId && (
                    <p className="text-sm text-destructive mt-1">{governorDetailsErrors.ismisId}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Course <span className="text-destructive">*</span>
                  </label>
                  <Select
                    value={governorDetails.course}
                    onChange={(e) => setGovernorDetails({ ...governorDetails, course: e.target.value })}
                    className={governorDetailsErrors.course ? "border-destructive" : ""}
                  >
                    <option value="">Select course</option>
                    {departments?.filter(d => d.isActive).map((department) => (
                      <option key={department.id} value={department.departmentKey}>
                        {department.title}
                      </option>
                    ))}
                  </Select>
                  {governorDetailsErrors.course && (
                    <p className="text-sm text-destructive mt-1">{governorDetailsErrors.course}</p>
                  )}
                </div>
              </div>
              <div className="flex gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowAssignGovernorModal(false);
                    setGovernorDetails({
                      firstName: "",
                      lastName: "",
                      middleName: "",
                      email: "",
                      ismisId: "",
                      course: "",
                    });
                    setGovernorDetailsErrors({});
                  }}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    // Validate form
                    const errors: Record<string, string> = {};
                    if (!governorDetails.firstName.trim()) errors.firstName = "First name is required";
                    if (!governorDetails.lastName.trim()) errors.lastName = "Last name is required";
                    if (!governorDetails.email.trim()) errors.email = "Email is required";
                    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(governorDetails.email)) errors.email = "Invalid email format";
                    if (!governorDetails.ismisId.trim()) errors.ismisId = "ISMIS ID is required";
                    if (!governorDetails.course.trim()) errors.course = "Course is required";

                    if (Object.keys(errors).length > 0) {
                      setGovernorDetailsErrors(errors);
                      return;
                    }

                    setGovernorDetailsErrors({});
                    
                    startTransition(async () => {
                      try {
                        const result = await createGovernorByPresident(governorDetails);
                        alert(result.message);
                        setShowAssignGovernorModal(false);
                        setGovernorDetails({
                          firstName: "",
                          lastName: "",
                          middleName: "",
                          email: "",
                          ismisId: "",
                          course: "",
                        });
                        window.location.reload();
                      } catch (error) {
                        setErrorModal({ message: error instanceof Error ? error.message : "Failed to create Governor" });
                      }
                    });
                  }}
                  disabled={isPending}
                  className="flex-1"
                >
                  {isPending ? "Processing..." : "Assign Governor"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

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
              <p className="text-sm">{errorModal.message}</p>
              <div className="flex gap-3 justify-end pt-4">
                <Button
                  onClick={() => setErrorModal(null)}
                  disabled={isPending}
                >
                  OK
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Success Modal */}
      {successModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full">
            <CardHeader>
              <CardTitle>Success</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm">{successModal.message}</p>
              <div className="flex gap-3 justify-end pt-4">
                <Button
                  onClick={() => setSuccessModal(null)}
                  disabled={isPending}
                >
                  OK
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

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

      {/* Flag Modal */}
      {showFlagModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full">
            <CardHeader>
              <CardTitle>{showFlagModal.flaggedAt ? "Un-Flag Student" : "Flag Student"}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">Student</p>
                  <p className="font-semibold">{showFlagModal.name}</p>
                  <p className="text-sm text-muted-foreground">{showFlagModal.studentId}</p>
                </div>
                {!showFlagModal.flaggedAt && (
                  <div>
                    <label className="block text-sm mb-2">Remarks</label>
                    <textarea
                      className="w-full px-3 py-2 bg-input-background border border-input rounded outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 resize-none"
                      rows={4}
                      value={flagRemarks}
                      onChange={(e) => setFlagRemarks(e.target.value)}
                      placeholder="Enter remarks for flag..."
                    />
                  </div>
                )}
                {showFlagModal.flaggedAt && showFlagModal.flaggedRemarks && (
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Current Remarks</p>
                    <p className="text-sm bg-gray-50 p-2 rounded">{showFlagModal.flaggedRemarks}</p>
                  </div>
                )}
                <div className="flex gap-3 justify-end pt-4">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowFlagModal(null);
                      setFlagRemarks("");
                    }}
                    disabled={isPending}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleSaveFlag}
                    disabled={isPending}
                    variant={showFlagModal.flaggedAt ? "outline" : "primary"}
                  >
                    {isPending ? "Processing..." : (showFlagModal.flaggedAt ? "Un-Flag Student" : "Flag Student")}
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
                {bulkFlagAction === "flag" ? "Flag All Students" : "Unflag All Students"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">
                    {bulkFlagAction === "flag"
                      ? `This will flag ${filtered.length} student(s).`
                      : `This will unflag ${filtered.length} student(s).`}
                  </p>
                </div>
                {bulkFlagAction === "flag" && (
                  <div>
                    <label className="block text-sm mb-2">Remarks</label>
                    <textarea
                      className="w-full px-3 py-2 bg-input-background border border-input rounded outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 resize-none"
                      rows={4}
                      value={bulkFlagRemarks}
                      onChange={(e) => setBulkFlagRemarks(e.target.value)}
                      placeholder="Enter remarks for flag..."
                    />
                  </div>
                )}
                <div className="flex gap-3 pt-4">
                  <Button
                    onClick={handleBulkFlag}
                    disabled={isPending}
                    variant={bulkFlagAction === "flag" ? "primary" : "outline"}
                    className="flex-1"
                  >
                    {isPending
                      ? (bulkFlagAction === "flag" ? "Flagging..." : "Unflagging...")
                      : (bulkFlagAction === "flag" ? "Flag All" : "Unflag All")}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowBulkFlagModal(false);
                      setBulkFlagRemarks("");
                    }}
                    className="flex-1"
                    disabled={isPending}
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
