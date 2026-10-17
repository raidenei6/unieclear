"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { officeApprovalPercentage, formatApprovalPercentage } from "@/lib/clearance-progress";
import {
  Edit,
  FileCheck,
  Power,
  PowerOff,
  Trash2,
  Users,
  X,
} from "lucide-react";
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
import { Badge } from "@/components/shared/eclearance/Badge";
import { ConfirmationDialog } from "@/components/shared/eclearance/ConfirmationDialog";
import type {
  ClearanceCycle,
  MonitoringStudent,
} from "@/types/eclearance";

interface ClearanceManagementViewProps {
  initialClearances: ClearanceCycle[];
  assignedCampus: string;
  userName?: string;
  onSetClearanceStatus: (
    clearanceId: number,
    active: boolean
  ) => Promise<ClearanceCycle>;
  onDeleteClearance: (clearanceId: number) => Promise<void>;
  onListStudents: (clearanceId: number) => Promise<MonitoringStudent[]>;
  onDeactivateAllClearances: () => Promise<void>;
}

function upsertClearance(
  list: ClearanceCycle[],
  updated: ClearanceCycle
): ClearanceCycle[] {
  const next = list.map((c) => {
    if (c.id === updated.id) return { ...c, status: updated.status };
    // If activating a clearance, activate all clearances with same school year and semester
    if (
      updated.status === "Active" &&
      c.campus === updated.campus &&
      c.schoolYear === updated.schoolYear &&
      c.semester === updated.semester
    ) {
      return { ...c, status: "Active" };
    }
    // If activating a clearance, deactivate ALL other active clearances (not in same period)
    if (
      updated.status === "Active" &&
      c.campus === updated.campus &&
      c.status === "Active" &&
      !(c.schoolYear === updated.schoolYear && c.semester === updated.semester)
    ) {
      return { ...c, status: "Inactive" };
    }
    // If deactivating a clearance, deactivate all clearances with same school year and semester
    if (
      updated.status === "Inactive" &&
      c.campus === updated.campus &&
      c.schoolYear === updated.schoolYear &&
      c.semester === updated.semester
    ) {
      return { ...c, status: "Inactive" };
    }
    return c;
  });
  const exists = next.some((c) => c.id === updated.id);
  if (!exists) return [updated, ...next];
  return next.sort((a, b) => b.id - a.id);
}

export function ClearanceManagementView({
  initialClearances,
  assignedCampus,
  onSetClearanceStatus,
  onDeleteClearance,
  onListStudents,
  onDeactivateAllClearances,
}: ClearanceManagementViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [clearances, setClearances] = useState(initialClearances);
  const [rowError, setRowError] = useState<string | null>(null);

  // "View Students" modal state.
  const [viewing, setViewing] = useState<ClearanceCycle | null>(null);
  const [students, setStudents] = useState<MonitoringStudent[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsError, setStudentsError] = useState<string | null>(null);
  const [studentQuery, setStudentQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "cleared" | "missing">("all");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<ClearanceCycle | null>(null);
  const [showDeactivateAllConfirm, setShowDeactivateAllConfirm] = useState(false);

  const openStudents = (cycle: ClearanceCycle) => {
    setViewing(cycle);
    setStudents([]);
    setStudentsError(null);
    setStudentQuery("");
    setStatusFilter("all");
    setStudentsLoading(true);
    startTransition(async () => {
      try {
        const list = await onListStudents(cycle.id);
        setStudents(list);
      } catch (err) {
        setStudentsError(
          err instanceof Error ? err.message : "Failed to load students."
        );
      } finally {
        setStudentsLoading(false);
      }
    });
  };

  useEffect(() => {
    setClearances(initialClearances);
  }, [initialClearances]);

  const activeCount = clearances.filter((c) => c.status === "Active").length;
  const totalStudents = clearances.reduce((sum, c) => sum + c.students, 0);
  const totalCleared = clearances.reduce((sum, c) => sum + c.cleared, 0);
  const totalApprovedOffices = clearances.reduce((sum, cycle) => sum + (cycle.approvedOffices ?? 0), 0);
  const totalOfficeApprovals = clearances.reduce((sum, cycle) => sum + (cycle.totalOffices ?? 0), 0);
  const approvalProgress = officeApprovalPercentage(totalApprovedOffices, totalOfficeApprovals);

  const stats = [
    {
      label: "Active Clearances",
      value: String(activeCount),
      icon: FileCheck,
      color: "bg-success",
    },
    {
      label: "Total Students",
      value: String(totalStudents),
      icon: FileCheck,
      color: "bg-secondary",
    },
    {
      label: "Cleared Students",
      value: String(totalCleared),
      icon: FileCheck,
      color: "bg-primary",
    },
    {
      label: "Office Approval Progress",
      value: formatApprovalPercentage(approvalProgress),
      icon: FileCheck,
      color: "bg-pending",
    },
  ];

  const runAction = (fn: () => Promise<void>) => {
    setRowError(null);
    startTransition(async () => {
      try {
        await fn();
        router.refresh();
      } catch (err) {
        setRowError(
          err instanceof Error ? err.message : "Action failed. Please try again."
        );
      }
    });
  };

  const handleToggleStatus = (cycle: ClearanceCycle) => {
    const activate = cycle.status !== "Active";
    runAction(async () => {
      const updated = await onSetClearanceStatus(cycle.id, activate);
      setClearances((prev) => upsertClearance(prev, updated));
    });
  };

  const handleDelete = (cycle: ClearanceCycle) => {
    setShowDeleteConfirm(cycle);
  };

  const handleConfirmDelete = () => {
    if (!showDeleteConfirm) return;

    const label = `${showDeleteConfirm.schoolYear} — Semester ${showDeleteConfirm.semester}`;
    runAction(async () => {
      await onDeleteClearance(showDeleteConfirm.id);
      setClearances((prev) => prev.filter((c) => c.id !== showDeleteConfirm.id));
      setShowDeleteConfirm(null);
    });
  };

  const handleDeactivateAll = () => {
    setShowDeactivateAllConfirm(true);
  };

  const handleConfirmDeactivateAll = () => {
    runAction(async () => {
      await onDeactivateAllClearances();
      setClearances((prev) => prev.map((c) => ({ ...c, status: "Inactive" })));
      setShowDeactivateAllConfirm(false);
    });
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-semibold mb-2">
          Clearance Management
        </h1>
        <p className="text-muted-foreground">
          Manage clearance cycles, activate/deactivate clearances, and monitor student progress.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <div className="flex items-center gap-4">
              <div
                className={`w-12 h-12 ${stat.color} rounded-lg flex items-center justify-center`}
              >
                <stat.icon className="w-6 h-6 text-white" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
                <p className="text-2xl font-semibold">{stat.value}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>All Clearances</CardTitle>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => router.push("/registrar/clearances/create")}
                disabled={isPending}
              >
                Create Clearance
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleDeactivateAll}
                disabled={isPending || activeCount === 0}
              >
                <PowerOff className="w-4 h-4 mr-2" />
                Delete All Clearances
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {rowError && (
            <p className="text-sm text-error mb-4 text-center">{rowError}</p>
          )}
          {clearances.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No clearance cycles yet. Create one to notify all offices.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>School Year</TableHead>
                  <TableHead>Semester</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Campus</TableHead>
                  <TableHead>Students</TableHead>
                  <TableHead>Cleared</TableHead>
                  <TableHead>Office Progress</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clearances.map((c) => {
                  const progress = officeApprovalPercentage(c.approvedOffices ?? 0, c.totalOffices ?? 0);
                  const isActive = c.status === "Active";
                  return (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">
                        {c.schoolYear}
                      </TableCell>
                      <TableCell>{c.semester}</TableCell>
                      <TableCell>
                        <span className="text-xs font-semibold text-[#4b1d8f] bg-[#4b1d8f]/10 px-2 py-1 rounded">
                          {c.clearanceType ? c.clearanceType.replace('_', ' ').toUpperCase() : 'N/A'}
                        </span>
                      </TableCell>
                      <TableCell>{c.campus}</TableCell>
                      <TableCell>{c.students}</TableCell>
                      <TableCell>{c.cleared}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2" title={`${c.approvedOffices ?? 0}/${c.totalOffices ?? 0} office approvals completed`}>
                          <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-success"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                          <span className="text-sm font-mono">{formatApprovalPercentage(progress)}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={isActive ? "active" : "inactive"}>
                          {c.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1 flex-wrap">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            title="View Students"
                            disabled={isPending}
                            onClick={() => openStudents(c)}
                          >
                            <Users className="w-4 h-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            title={isActive ? "Deactivate" : "Activate"}
                            disabled={isPending}
                            onClick={() => handleToggleStatus(c)}
                          >
                            {isActive ? (
                              <PowerOff className="w-4 h-4" />
                            ) : (
                              <Power className="w-4 h-4 text-success" />
                            )}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            title="Edit"
                            disabled={isPending}
                            onClick={() => router.push(`/registrar/clearances/update/${c.id}`)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            title="Delete"
                            disabled={isPending}
                            onClick={() => handleDelete(c)}
                          >
                            <Trash2 className="w-4 h-4 text-error" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {viewing && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-4xl max-h-[90vh] flex flex-col">
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <CardTitle>
                    Students — {viewing.schoolYear} · Semester {viewing.semester}
                  </CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    {viewing.campus}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewing(null)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </CardHeader>
            <CardContent className="overflow-y-auto">
              {studentsLoading ? (
                <p className="text-center text-muted-foreground py-8">
                  Loading students…
                </p>
              ) : studentsError ? (
                <p className="text-center text-error py-8">{studentsError}</p>
              ) : students.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  No students are enrolled in this clearance.
                </p>
              ) : (
                (() => {
                  const fullyCleared = students.filter(
                    (s) => s.totalOffices > 0 && s.cleared === s.totalOffices
                  ).length;
                  const missing = students.length - fullyCleared;
                  const q = studentQuery.trim().toLowerCase();
                  const filtered = students.filter((s) => {
                    const isCleared =
                      s.totalOffices > 0 && s.cleared === s.totalOffices;
                    if (statusFilter === "cleared" && !isCleared) return false;
                    if (statusFilter === "missing" && isCleared) return false;
                    if (!q) return true;
                    return (
                      s.studentId.toLowerCase().includes(q) ||
                      s.name.toLowerCase().includes(q)
                    );
                  });

                  return (
                    <>
                      <div className="flex flex-wrap items-center gap-2 mb-4">
                        <button
                          type="button"
                          onClick={() => setStatusFilter("all")}
                          className={`px-3 py-1.5 rounded-md text-sm font-medium border ${
                            statusFilter === "all"
                              ? "bg-primary text-white border-primary"
                              : "border-border text-muted-foreground"
                          }`}
                        >
                          All ({students.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setStatusFilter("cleared")}
                          className={`px-3 py-1.5 rounded-md text-sm font-medium border ${
                            statusFilter === "cleared"
                              ? "bg-success text-white border-success"
                              : "border-border text-muted-foreground"
                          }`}
                        >
                          Cleared ({fullyCleared})
                        </button>
                        <button
                          type="button"
                          onClick={() => setStatusFilter("missing")}
                          className={`px-3 py-1.5 rounded-md text-sm font-medium border ${
                            statusFilter === "missing"
                              ? "bg-error text-white border-error"
                              : "border-border text-muted-foreground"
                          }`}
                        >
                          Missing ({missing})
                        </button>
                        <div className="relative ml-auto w-full sm:w-64">
                          <input
                            type="text"
                            placeholder="Search ID or name…"
                            value={studentQuery}
                            onChange={(e) => setStudentQuery(e.target.value)}
                            className="w-full px-3 py-2 border rounded-md text-sm"
                          />
                        </div>
                      </div>

                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Student ID</TableHead>
                            <TableHead>Name</TableHead>
                            <TableHead>Course</TableHead>
                            <TableHead>Year</TableHead>
                            <TableHead className="text-center">Cleared</TableHead>
                            <TableHead className="text-center">Pending</TableHead>
                            <TableHead className="text-center">
                              Not Cleared
                            </TableHead>
                            <TableHead>Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filtered.map((s) => {
                            const isCleared =
                              s.totalOffices > 0 && s.cleared === s.totalOffices;
                            return (
                              <TableRow key={s.id}>
                                <TableCell className="font-mono font-medium">
                                  {s.studentId}
                                </TableCell>
                                <TableCell>{s.name}</TableCell>
                                <TableCell>{s.course}</TableCell>
                                <TableCell>{s.year}</TableCell>
                                <TableCell className="text-center">
                                  {s.cleared}/{s.totalOffices}
                                </TableCell>
                                <TableCell className="text-center">
                                  {s.pending}
                                </TableCell>
                                <TableCell className="text-center">
                                  {s.notCleared}
                                </TableCell>
                                <TableCell>
                                  <Badge
                                    variant={isCleared ? "cleared" : "pending"}
                                  >
                                    {isCleared ? "Cleared" : "Missing"}
                                  </Badge>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                      {filtered.length === 0 && (
                        <p className="text-center text-muted-foreground py-6">
                          No students match this filter.
                        </p>
                      )}
                    </>
                  );
                })()
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <ConfirmationDialog
        isOpen={!!showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Clearance"
        message={`Delete clearance "${showDeleteConfirm?.schoolYear} — Semester ${showDeleteConfirm?.semester}"? This removes all office evaluations for this period.`}
        confirmText="Delete"
        variant="destructive"
        isSubmitting={isPending}
      />

      <ConfirmationDialog
        isOpen={showDeactivateAllConfirm}
        onClose={() => setShowDeactivateAllConfirm(false)}
        onConfirm={handleConfirmDeactivateAll}
        title="Delete All Clearances"
        message="Are you sure you want to delete all clearances? This will permanently delete all clearance cycles and their associated data for your campus."
        confirmText="Delete All"
        variant="destructive"
        isSubmitting={isPending}
      />
    </div>
  );
}
