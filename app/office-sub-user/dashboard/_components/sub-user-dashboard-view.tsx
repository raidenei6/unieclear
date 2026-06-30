"use client";

import { useState, useTransition } from "react";
import { Users, Clock, CheckCircle, Check, X, MessageSquare } from "lucide-react";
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
import { approveStudentClearance, assignToExecutiveBoard } from "@/lib/actions/office-sub-user-approval-actions";
import { approveStudentBySubUser } from "@/lib/actions/sub-user-approval-actions";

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
}

interface SubUserDashboardViewProps {
  assignedStudents: AssignedStudent[];
  campus: string;
}

export function SubUserDashboardView({
  assignedStudents,
  campus,
}: SubUserDashboardViewProps) {
  const [isPending, startTransition] = useTransition();
  const [selectedStudent, setSelectedStudent] = useState<AssignedStudent | null>(null);
  const [remarks, setRemarks] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "approved">("all");
  const [showBulkAssignModal, setShowBulkAssignModal] = useState(false);
  const [bulkAssignAction, setBulkAssignAction] = useState<"assign" | "unassign">("assign");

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
        await approveStudentClearance({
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
              onClick={() => {
                // Determine if we should assign or unassign based on filtered students
                const hasAssignedStudents = filtered.some(s => s.executiveBoardAssignedAt);
                setBulkAssignAction(hasAssignedStudents ? "unassign" : "assign");
                setShowBulkAssignModal(true);
              }}
              className="ml-auto"
            >
              {filtered.some(s => s.executiveBoardAssignedAt) 
                ? "Un-Assign to Executive Board" 
                : "Assign to Executive Board"}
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
                            disabled={isPending || (student.executiveBoardAssignedAt && !student.executiveBoardApprovedAt) || false}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-full"
                            title={
                              student.executiveBoardAssignedAt && !student.executiveBoardApprovedAt
                                ? "Cannot approve: Executive Board must approve first"
                                : "Approve student"
                            }
                          >
                            <Check className="h-5 w-5" />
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

      {/* Bulk Assign to Executive Board Modal */}
      {showBulkAssignModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full">
            <CardHeader>
              <CardTitle>
                {bulkAssignAction === "assign" ? "Assign to Executive Board" : "Un-Assign to Executive Board"}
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
                <div className="flex gap-3 pt-4">
                  <Button
                    onClick={() => {
                      startTransition(async () => {
                        try {
                          for (const student of filtered) {
                            await assignToExecutiveBoard({
                              statusId: student.statusId,
                              assign: bulkAssignAction === "assign",
                            });
                          }
                          setShowBulkAssignModal(false);
                          window.location.reload();
                        } catch (error) {
                          alert(error instanceof Error ? error.message : `Failed to ${bulkAssignAction} students to Executive Board`);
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
                    onClick={() => setShowBulkAssignModal(false)}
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
