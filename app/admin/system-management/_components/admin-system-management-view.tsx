"use client";

import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
import { Badge } from "@/components/shared/eclearance/Badge";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/shared/eclearance/Table";
import type { SystemRow } from "@/lib/supabase/queries";

interface AdminSystemManagementViewProps {
  initialSystems: SystemRow[];
  assignedCampus: string;
  onCreate: (data: { system_key: string; title: string }) => Promise<void>;
  onUpdate: (data: { system_id: number; title: string; is_active: boolean }) => Promise<void>;
  onDelete: (systemId: number) => Promise<void>;
}

export function AdminSystemManagementView({
  initialSystems,
  assignedCampus,
  onCreate,
  onUpdate,
  onDelete,
}: AdminSystemManagementViewProps) {
  const [systems, setSystems] = useState(initialSystems);
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [createForm, setCreateForm] = useState({ system_key: "", title: "" });
  const [editForm, setEditForm] = useState({ title: "", is_active: true });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const maxSortOrder = systems.length > 0 ? Math.max(...systems.map((s) => s.sortOrder)) : 0;
      await onCreate({ ...createForm, sort_order: maxSortOrder + 1 } as any);
      setSystems((prev) => [
        ...prev,
        {
          id: Date.now(),
          systemKey: createForm.system_key,
          title: createForm.title,
          isActive: true,
          sortOrder: maxSortOrder + 1,
          campusId: 0,
        },
      ]);
      setCreateForm({ system_key: "", title: "" });
      setShowCreate(false);
    } catch (error) {
      console.error("Failed to create system:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (system: SystemRow) => {
    setEditingId(system.id);
    setEditForm({ title: system.title, is_active: system.isActive });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setIsSubmitting(true);
    try {
      await onUpdate({ system_id: editingId, ...editForm });
      setSystems((prev) =>
        prev.map((s) =>
          s.id === editingId
            ? { ...s, title: editForm.title, isActive: editForm.is_active }
            : s
        )
      );
      setEditingId(null);
    } catch (error) {
      console.error("Failed to update system:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!showDeleteConfirm) return;
    setIsSubmitting(true);
    try {
      await onDelete(showDeleteConfirm);
      setSystems((prev) => prev.filter((s) => s.id !== showDeleteConfirm));
      setShowDeleteConfirm(null);
    } catch (error) {
      console.error("Failed to delete system:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-3 sm:p-4 md:p-6 lg:p-8">
      <div className="mb-4 sm:mb-6 md:mb-8">
        <h1 className="font-heading text-base sm:text-lg md:text-xl lg:text-2xl font-semibold mb-1 sm:mb-2">
          System Management
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Manage systems for {assignedCampus} campus
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3 sm:pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <CardTitle className="text-base sm:text-lg">Systems</CardTitle>
            <Button size="sm" onClick={() => setShowCreate(true)} className="flex items-center gap-2">
              <Plus className="w-4 h-4" /> Add System
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {showCreate && (
            <form onSubmit={handleCreate} className="mb-4 sm:mb-6 p-3 sm:p-4 border rounded-lg space-y-3 sm:space-y-4">
              <h3 className="font-semibold text-sm sm:text-base">Create New System</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="block text-xs sm:text-sm mb-1 sm:mb-2">System Key</label>
                  <Input
                    value={createForm.system_key}
                    onChange={(e) => setCreateForm({ ...createForm, system_key: e.target.value })}
                    placeholder="e.g. new_system"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs sm:text-sm mb-1 sm:mb-2">Title</label>
                  <Input
                    value={createForm.title}
                    onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                    placeholder="e.g. New System"
                    required
                  />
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

          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Key</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {systems.map((system) => (
                  <TableRow key={system.id}>
                    <TableCell className="font-mono">{system.systemKey}</TableCell>
                    <TableCell>
                      {editingId === system.id ? (
                        <Input
                          value={editForm.title}
                          onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                          className="w-full"
                        />
                      ) : (
                        system.title
                      )}
                    </TableCell>
                    <TableCell>
                      {editingId === system.id ? (
                        <select
                          value={editForm.is_active.toString()}
                          onChange={(e) => setEditForm({ ...editForm, is_active: e.target.value === "true" })}
                          className="border rounded px-2 py-1"
                        >
                          <option value="true">Active</option>
                          <option value="false">Inactive</option>
                        </select>
                      ) : (
                        <Badge variant={system.isActive ? "active" : "inactive"}>
                          {system.isActive ? "Active" : "Inactive"}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {editingId === system.id ? (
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
                          <Button size="sm" variant="outline" onClick={() => handleEdit(system)}>
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setShowDeleteConfirm(system.id)}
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
          </div>

          {showDeleteConfirm && (
            <div className="mt-4 p-3 sm:p-4 border border-red-200 bg-red-50 rounded-lg">
              <p className="text-xs sm:text-sm text-red-800 mb-3">
                Are you sure you want to delete this system? This will also remove all system access assignments.
              </p>
              <div className="flex gap-2">
                <Button size="sm" variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
                  {isSubmitting ? "Deleting..." : "Delete"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setShowDeleteConfirm(null)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
