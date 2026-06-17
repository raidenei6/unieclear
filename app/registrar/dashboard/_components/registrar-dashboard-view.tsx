"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Edit,
  FileCheck,
  Plus,
  Power,
  PowerOff,
  Save,
  Trash2,
  TrendingUp,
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
import { Input } from "@/components/shared/eclearance/Input";
import { Select } from "@/components/shared/eclearance/Select";
import { Badge } from "@/components/shared/eclearance/Badge";
import { Pagination } from "@/components/shared/eclearance/Pagination";
import { SEMESTERS } from "@/lib/constants";
import type {
  ClearanceCycle,
  CreateClearanceInput,
  MonitoringStudent,
  RosterStudentPreview,
  UpdateClearanceInput,
} from "@/types/eclearance";

const PREVIEW_PAGE_SIZE = 10;

interface RosterPeriod {
  schoolYear: string;
  semester: string;
  students: number;
}

interface RegistrarDashboardViewProps {
  initialClearances: ClearanceCycle[];
  rosterPeriods: RosterPeriod[];
  assignedCampus: string;
  userName?: string;
  onCreateClearance: (data: CreateClearanceInput) => Promise<ClearanceCycle>;
  onUpdateClearance: (data: UpdateClearanceInput) => Promise<ClearanceCycle>;
  onSetClearanceStatus: (
    clearanceId: number,
    active: boolean
  ) => Promise<ClearanceCycle>;
  onDeleteClearance: (clearanceId: number) => Promise<void>;
  onListStudents: (clearanceId: number) => Promise<MonitoringStudent[]>;
  onPreviewRoster: (
    schoolYear: string,
    semester: string
  ) => Promise<RosterStudentPreview[]>;
}

function upsertClearance(
  list: ClearanceCycle[],
  updated: ClearanceCycle
): ClearanceCycle[] {
  const next = list.map((c) => {
    if (c.id === updated.id) return updated;
    if (
      updated.status === "Active" &&
      c.campus === updated.campus &&
      c.status === "Active"
    ) {
      return { ...c, status: "Inactive" };
    }
    return c;
  });
  const exists = next.some((c) => c.id === updated.id);
  if (!exists) return [updated, ...next];
  return next.sort((a, b) => b.id - a.id);
}

export function RegistrarDashboardView({
  initialClearances,
  rosterPeriods,
  assignedCampus,
  onCreateClearance,
  onUpdateClearance,
  onSetClearanceStatus,
  onDeleteClearance,
  onListStudents,
  onPreviewRoster,
}: RegistrarDashboardViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [clearances, setClearances] = useState(initialClearances);
  const [schoolYear, setSchoolYear] = useState("");
  const [semester, setSemester] = useState<string>(SEMESTERS[0]);
  const [formError, setFormError] = useState<string | null>(null);

  // Read-only preview of the roster students a clearance would enroll for the
  // entered school year + semester. Loaded on demand before creating.
  const [preview, setPreview] = useState<RosterStudentPreview[] | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewPage, setPreviewPage] = useState(1);
  const [rowError, setRowError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ClearanceCycle | null>(null);
  const [editSchoolYear, setEditSchoolYear] = useState("");
  const [editSemester, setEditSemester] = useState<string>(SEMESTERS[0]);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // "View Students" modal state.
  const [viewing, setViewing] = useState<ClearanceCycle | null>(null);
  const [students, setStudents] = useState<MonitoringStudent[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsError, setStudentsError] = useState<string | null>(null);
  const [studentQuery, setStudentQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "cleared" | "missing">("all");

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

  // Clear any loaded preview whenever the entered period changes, so a stale
  // student list can't be created against a different school year/semester.
  useEffect(() => {
    setPreview(null);
    setPreviewError(null);
    setPreviewPage(1);
  }, [schoolYear, semester]);

  const activeCount = clearances.filter((c) => c.status === "Active").length;
  const totalStudents = clearances.reduce((sum, c) => sum + c.students, 0);
  const totalCleared = clearances.reduce((sum, c) => sum + c.cleared, 0);
  const completionRate =
    totalStudents > 0 ? Math.round((totalCleared / totalStudents) * 100) : 0;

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
      icon: TrendingUp,
      color: "bg-secondary",
    },
    {
      label: "Cleared Students",
      value: String(totalCleared),
      icon: FileCheck,
      color: "bg-primary",
    },
    {
      label: "Completion Rate",
      value: `${completionRate}%`,
      icon: TrendingUp,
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

  const openCreate = () => {
    setSchoolYear("");
    setSemester(SEMESTERS[0]);
    setPreview(null);
    setPreviewError(null);
    setFormError(null);
    setShowCreateModal(true);
  };

  const handleLoadPreview = () => {
    setFormError(null);
    setPreviewError(null);
    if (!schoolYear.trim()) {
      setPreviewError("Enter a school year first.");
      return;
    }
    setPreviewLoading(true);
    startTransition(async () => {
      try {
        const list = await onPreviewRoster(schoolYear.trim(), semester);
        setPreview(list);
        setPreviewPage(1);
      } catch (err) {
        setPreviewError(
          err instanceof Error ? err.message : "Failed to load roster students."
        );
      } finally {
        setPreviewLoading(false);
      }
    });
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!schoolYear.trim()) {
      setFormError("Enter a school year to create a clearance for.");
      return;
    }
    if (!preview || preview.length === 0) {
      setFormError(
        "Load the roster students for this school year & semester first. A clearance needs at least one student."
      );
      return;
    }
    startTransition(async () => {
      try {
        const created = await onCreateClearance({
          schoolYear: schoolYear.trim(),
          semester,
        });
        setClearances((prev) => upsertClearance(prev, created));
        setFormError(null);
        setShowCreateModal(false);
        router.refresh();
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : "Failed to create clearance."
        );
      }
    });
  };

  const openEdit = (cycle: ClearanceCycle) => {
    setEditing(cycle);
    setEditSchoolYear(cycle.schoolYear);
    setEditSemester(cycle.semester);
    setRowError(null);
  };

  const closeEdit = () => {
    setEditing(null);
    setRowError(null);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    runAction(async () => {
      const updated = await onUpdateClearance({
        id: editing.id,
        schoolYear: editSchoolYear,
        semester: editSemester,
      });
      setClearances((prev) => upsertClearance(prev, updated));
      closeEdit();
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
    const label = `${cycle.schoolYear} — Semester ${cycle.semester}`;
    if (
      !window.confirm(
        `Delete clearance "${label}"? This removes all office evaluations for this period.`
      )
    ) {
      return;
    }
    runAction(async () => {
      await onDeleteClearance(cycle.id);
      setClearances((prev) => prev.filter((c) => c.id !== cycle.id));
      if (editing?.id === cycle.id) closeEdit();
    });
  };

  return (
    <div className="p-8">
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
        <CardHeader className="flex items-center justify-between">
          <CardTitle>Clearance Management</CardTitle>
          <Button onClick={openCreate} disabled={isPending}>
            <Plus className="w-4 h-4" />
            Create Clearance
          </Button>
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
                  <TableHead>Campus</TableHead>
                  <TableHead>Students</TableHead>
                  <TableHead>Cleared</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clearances.map((c) => {
                  const progress =
                    c.students > 0
                      ? Math.round((c.cleared / c.students) * 100)
                      : 0;
                  const isActive = c.status === "Active";
                  return (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">
                        {c.schoolYear}
                      </TableCell>
                      <TableCell>{c.semester}</TableCell>
                      <TableCell>{c.campus}</TableCell>
                      <TableCell>{c.students}</TableCell>
                      <TableCell>{c.cleared}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-success"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                          <span className="text-sm font-mono">{progress}%</span>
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
                            onClick={() => openEdit(c)}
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

      {editing && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Edit Clearance</CardTitle>
                <button
                  type="button"
                  onClick={closeEdit}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleEditSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm mb-2">School Year *</label>
                  <Input
                    value={editSchoolYear}
                    onChange={(e) => setEditSchoolYear(e.target.value)}
                    placeholder="2024-2025"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm mb-2">Semester *</label>
                  <Select
                    value={editSemester}
                    onChange={(e) => setEditSemester(e.target.value)}
                  >
                    {SEMESTERS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-sm mb-2">Campus</label>
                  <Input value={editing.campus} disabled />
                </div>
                <div className="flex gap-3 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={closeEdit}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" className="flex-1" disabled={isPending}>
                    <Save className="w-4 h-4" />
                    {isPending ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-2xl max-h-[90vh] flex flex-col">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Create New Clearance</CardTitle>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </CardHeader>
            <CardContent className="overflow-y-auto">
              <form onSubmit={handleCreate} className="space-y-4">
                {formError && (
                  <p className="text-sm text-error text-center">{formError}</p>
                )}
                <p className="text-sm text-muted-foreground">
                  Enter the school year &amp; semester, then load the imported
                  roster students. The clearance enrolls exactly those students
                  with all offices (Library, Faculty, SSG, etc.). Only one cycle
                  can be active at a time.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm mb-2">School Year *</label>
                    <Input
                      list="roster-school-years"
                      value={schoolYear}
                      onChange={(e) => setSchoolYear(e.target.value)}
                      placeholder="2025-2026"
                      required
                    />
                    <datalist id="roster-school-years">
                      {Array.from(
                        new Set(rosterPeriods.map((p) => p.schoolYear))
                      ).map((sy) => (
                        <option key={sy} value={sy} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-sm mb-2">Semester *</label>
                    <Select
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                    >
                      {SEMESTERS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm mb-2">Campus</label>
                  <Input value={assignedCampus} disabled />
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
                  <p className="text-sm font-medium">Roster Students</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleLoadPreview}
                    disabled={previewLoading || !schoolYear.trim()}
                  >
                    <Users className="w-4 h-4" />
                    {previewLoading ? "Loading..." : "Load Students"}
                  </Button>
                </div>

                {previewError && (
                  <p className="text-sm text-error">{previewError}</p>
                )}

                {preview !== null && !previewError && (
                  preview.length === 0 ? (
                    <p className="text-sm text-error">
                      No roster students were imported for {schoolYear.trim()} —
                      Semester {semester} on {assignedCampus}. Ask the admin to
                      import this roster first.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-sm text-muted-foreground">
                        {preview.length}{" "}
                        {preview.length === 1 ? "student" : "students"} will be
                        enrolled in this clearance.
                      </p>
                      <div className="rounded-lg border border-border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>School ID</TableHead>
                              <TableHead>Name</TableHead>
                              <TableHead>Course</TableHead>
                              <TableHead>Year</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {preview
                              .slice(
                                (previewPage - 1) * PREVIEW_PAGE_SIZE,
                                previewPage * PREVIEW_PAGE_SIZE
                              )
                              .map((s) => (
                                <TableRow key={s.schoolId}>
                                  <TableCell className="font-mono">
                                    {s.schoolId}
                                  </TableCell>
                                  <TableCell className="font-medium">
                                    {s.name}
                                  </TableCell>
                                  <TableCell>{s.course}</TableCell>
                                  <TableCell>{s.year}</TableCell>
                                </TableRow>
                              ))}
                          </TableBody>
                        </Table>
                      </div>
                      <Pagination
                        page={previewPage}
                        pageSize={PREVIEW_PAGE_SIZE}
                        totalItems={preview.length}
                        onPageChange={setPreviewPage}
                      />
                    </div>
                  )
                )}

                <div className="flex gap-3 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setShowCreateModal(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="flex-1"
                    disabled={
                      isPending || !preview || preview.length === 0
                    }
                  >
                    <Plus className="w-4 h-4" />
                    {isPending ? "Creating..." : "Create Clearance"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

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
                          <Input
                            placeholder="Search ID or name…"
                            value={studentQuery}
                            onChange={(e) => setStudentQuery(e.target.value)}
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
    </div>
  );
}
