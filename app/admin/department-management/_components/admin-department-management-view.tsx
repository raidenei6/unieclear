"use client";

import { useState } from "react";
import { Plus, Pencil, Trash2, AlertTriangle } from "lucide-react";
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
import type { DepartmentRow } from "@/lib/supabase/queries";

interface AdminDepartmentManagementViewProps {
  initialDepartments: DepartmentRow[];
  initialColleges: { id: number; collegeKey: string; title: string; isActive: boolean; sortOrder: number }[];
  assignedCampus: string;
  onCreate: (data: { department_key: string; title: string; sort_order?: number; college_id?: number | null }) => Promise<void>;
  onUpdate: (data: { department_id: number; title?: string; is_active?: boolean; sort_order?: number; college_id?: number | null }) => Promise<void>;
  onDelete: (data: { department_id: number }) => Promise<void>;
}

export function AdminDepartmentManagementView({
  initialDepartments,
  initialColleges,
  assignedCampus,
  onCreate,
  onUpdate,
  onDelete,
}: AdminDepartmentManagementViewProps) {
  const [departments, setDepartments] = useState(initialDepartments);
  const [colleges] = useState(initialColleges);
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [createForm, setCreateForm] = useState({ department_key: "", title: "", college_id: "" });
  const [editForm, setEditForm] = useState({ title: "", is_active: true, college_id: "" });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const maxSortOrder = departments.length > 0 ? Math.max(...departments.map((d) => d.sortOrder)) : 0;
      await onCreate({ 
        ...createForm, 
        sort_order: maxSortOrder + 1,
        college_id: createForm.college_id ? Number(createForm.college_id) : null
      });
      setDepartments((prev) => [
        ...prev,
        {
          id: Date.now(),
          departmentKey: createForm.department_key,
          title: createForm.title,
          isActive: true,
          sortOrder: maxSortOrder + 1,
          collegeId: createForm.college_id ? Number(createForm.college_id) : null,
        },
      ]);
      setCreateForm({ department_key: "", title: "", college_id: "" });
      setShowCreate(false);
    } catch (error) {
      console.error("Failed to create department:", error);
      setError(error instanceof Error ? error.message : "Failed to create department");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (department: DepartmentRow) => {
    setEditingId(department.id);
    setEditForm({ 
      title: department.title, 
      is_active: department.isActive,
      college_id: department.collegeId ? String(department.collegeId) : ""
    });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setIsSubmitting(true);
    try {
      await onUpdate({ 
        department_id: editingId, 
        ...editForm,
        college_id: editForm.college_id ? Number(editForm.college_id) : null
      });
      setDepartments((prev) =>
        prev.map((d) =>
          d.id === editingId
            ? { 
                ...d, 
                title: editForm.title, 
                isActive: editForm.is_active,
                collegeId: editForm.college_id ? Number(editForm.college_id) : null
              }
            : d
        )
      );
      setEditingId(null);
    } catch (error) {
      console.error("Failed to update department:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!showDeleteConfirm) return;
    setIsSubmitting(true);
    try {
      await onDelete({ department_id: showDeleteConfirm });
      setDepartments((prev) => prev.filter((d) => d.id !== showDeleteConfirm));
      setShowDeleteConfirm(null);
    } catch (error) {
      console.error("Failed to delete department:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">Department Management</h1>
        <p className="text-muted-foreground">
          Add, update, or delete departments for {assignedCampus}
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Departments</CardTitle>
            <Button size="sm" onClick={() => setShowCreate(true)} className="flex items-center gap-2">
              <Plus className="w-4 h-4" /> Add Department
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {showCreate && (
            <form onSubmit={handleCreate} className="mb-6 p-4 border rounded-lg space-y-4">
              <h3 className="font-semibold">Create New Department</h3>
              {error && (
                <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md">
                  {error}
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm mb-2">Department Key</label>
                  <Input
                    value={createForm.department_key}
                    onChange={(e) => setCreateForm({ ...createForm, department_key: e.target.value })}
                    placeholder="e.g. college_of_engineering"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm mb-2">Title</label>
                  <Input
                    value={createForm.title}
                    onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                    placeholder="e.g. College of Engineering"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm mb-2">College (Optional)</label>
                  <select
                    value={createForm.college_id}
                    onChange={(e) => setCreateForm({ ...createForm, college_id: e.target.value })}
                    className="border rounded px-3 py-2 w-full"
                  >
                    <option value="">No College</option>
                    {colleges.map((college) => (
                      <option key={college.id} value={college.id}>
                        {college.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Creating..." : "Create"}
                </Button>
                <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          )}

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Key</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>College</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {departments.map((department) => (
                <TableRow key={department.id}>
                  <TableCell className="font-mono">{department.departmentKey}</TableCell>
                  <TableCell>
                    {editingId === department.id ? (
                      <Input
                        value={editForm.title}
                        onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                        className="w-full"
                      />
                    ) : (
                      department.title
                    )}
                  </TableCell>
                  <TableCell>
                    {editingId === department.id ? (
                      <select
                        value={editForm.college_id}
                        onChange={(e) => setEditForm({ ...editForm, college_id: e.target.value })}
                        className="border rounded px-2 py-1"
                      >
                        <option value="">No College</option>
                        {colleges.map((college) => (
                          <option key={college.id} value={college.id}>
                            {college.title}
                          </option>
                        ))}
                      </select>
                    ) : (
                      department.collegeId ? colleges.find(c => c.id === department.collegeId)?.title || "—" : "—"
                    )}
                  </TableCell>
                  <TableCell>
                    {editingId === department.id ? (
                      <select
                        value={editForm.is_active.toString()}
                        onChange={(e) => setEditForm({ ...editForm, is_active: e.target.value === "true" })}
                        className="border rounded px-2 py-1"
                      >
                        <option value="true">Active</option>
                        <option value="false">Inactive</option>
                      </select>
                    ) : (
                      <Badge variant={department.isActive ? "active" : "inactive"}>
                        {department.isActive ? "Active" : "Inactive"}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {editingId === department.id ? (
                      <div className="flex gap-2 justify-end">
                        <Button size="sm" onClick={handleUpdate} disabled={isSubmitting}>
                          {isSubmitting ? "Saving..." : "Save"}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <div className="flex gap-2 justify-end">
                        <Button size="sm" variant="outline" onClick={() => handleEdit(department)}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setShowDeleteConfirm(department.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {showDeleteConfirm && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div className="bg-background rounded-lg p-6 max-w-md w-full mx-4 shadow-lg">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 bg-destructive/10 rounded-full flex items-center justify-center">
                    <AlertTriangle className="w-6 h-6 text-destructive" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">Delete Department?</h3>
                    <p className="text-sm text-muted-foreground">This action cannot be undone</p>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mb-6">
                  Are you sure you want to delete this department?
                </p>
                <div className="flex gap-3 justify-end">
                  <Button variant="outline" onClick={() => setShowDeleteConfirm(null)}>
                    Cancel
                  </Button>
                  <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
                    {isSubmitting ? "Deleting..." : "Delete"}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
