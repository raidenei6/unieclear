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
  X,
  UserCircle,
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
import { SEMESTERS } from "@/lib/constants";
import type {
  ClearanceCycle,
  CreateClearanceInput,
  UpdateClearanceInput,
} from "@/types/eclearance";

interface RegistrarDashboardViewProps {
  initialClearances: ClearanceCycle[];
  assignedCampus: string;
  userName?: string;
  onCreateClearance: (data: CreateClearanceInput) => Promise<ClearanceCycle>;
  onUpdateClearance: (data: UpdateClearanceInput) => Promise<ClearanceCycle>;
  onSetClearanceStatus: (
    clearanceId: number,
    active: boolean
  ) => Promise<ClearanceCycle>;
  onDeleteClearance: (clearanceId: number) => Promise<void>;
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
  assignedCampus,
  userName,
  onCreateClearance,
  onUpdateClearance,
  onSetClearanceStatus,
  onDeleteClearance,
}: RegistrarDashboardViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [clearances, setClearances] = useState(initialClearances);
  const [schoolYear, setSchoolYear] = useState("2024-2025");
  const [semester, setSemester] = useState<string>(SEMESTERS[0]);
  const [formError, setFormError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ClearanceCycle | null>(null);
  const [editSchoolYear, setEditSchoolYear] = useState("");
  const [editSemester, setEditSemester] = useState<string>(SEMESTERS[0]);
  const [showCreateModal, setShowCreateModal] = useState(false);

  useEffect(() => {
    setClearances(initialClearances);
  }, [initialClearances]);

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

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    startTransition(async () => {
      try {
        const created = await onCreateClearance({ schoolYear, semester });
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
    <div className="ml-64 flex-1 p-8">
      <header className="mb-8 flex items-center justify-between border-b border-[#ccc3d4] pb-4">
        <div>
          <h1 className="font-heading text-2xl font-semibold mb-2">
            Registrar Dashboard
          </h1>
          <p className="text-muted-foreground">
            Manage clearance cycles for {assignedCampus}. Offices receive student
            evaluations when a cycle is active.
          </p>
        </div>
        <div className="flex items-center gap-3 ml-auto">
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-bold text-[#271900]">{userName || "Registrar"}</p>
              <p className="text-xs text-[#4a4452]">Registrar</p>
            </div>
            <div className="w-10 h-10 rounded-full bg-[#ffdea7] flex items-center justify-center overflow-hidden border border-[#7b7483]">
              <UserCircle className="h-6 w-6 text-[#4a4452]" />
            </div>
          </div>
        </div>
      </header>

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
          <Button onClick={() => setShowCreateModal(true)} disabled={isPending}>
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
          <Card className="w-full max-w-md">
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
            <CardContent>
              <form onSubmit={handleCreate} className="space-y-4">
                {formError && (
                  <p className="text-sm text-error mb-4 text-center">{formError}</p>
                )}
                <p className="text-sm text-muted-foreground mb-4">
                  Creating a clearance enrolls roster students with all offices
                  (Library, Faculty, SSG, etc.). Only one cycle can be active at a
                  time.
                </p>
                <div>
                  <label className="block text-sm mb-2">School Year *</label>
                  <Input
                    value={schoolYear}
                    onChange={(e) => setSchoolYear(e.target.value)}
                    placeholder="2024-2025"
                    required
                  />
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
                <div>
                  <label className="block text-sm mb-2">Campus</label>
                  <Input value={assignedCampus} disabled />
                </div>
                <div className="flex gap-3 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setShowCreateModal(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" className="flex-1" disabled={isPending}>
                    <Plus className="w-4 h-4" />
                    {isPending ? "Creating..." : "Create Clearance"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
