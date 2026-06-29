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

interface PositionRow {
  id: number;
  positionKey: string;
  title: string;
  isActive: boolean;
  sortOrder: number;
}

interface AdminPositionManagementViewProps {
  initialPositions: PositionRow[];
  assignedCampus: string;
  onCreate: (data: { position_key: string; title: string; sort_order?: number }) => Promise<void>;
  onUpdate: (data: { position_id: number; title?: string; is_active?: boolean; sort_order?: number }) => Promise<void>;
  onDelete: (data: { position_id: number }) => Promise<void>;
}

export function AdminPositionManagementView({
  initialPositions,
  assignedCampus,
  onCreate,
  onUpdate,
  onDelete,
}: AdminPositionManagementViewProps) {
  const [positions, setPositions] = useState(initialPositions);
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [createForm, setCreateForm] = useState({ position_key: "", title: "" });
  const [editForm, setEditForm] = useState({ title: "", is_active: true });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const maxSortOrder = positions.length > 0 ? Math.max(...positions.map((d) => d.sortOrder)) : 0;
      await onCreate({ ...createForm, sort_order: maxSortOrder + 1 });
      setPositions((prev) => [
        ...prev,
        {
          id: Date.now(),
          positionKey: createForm.position_key,
          title: createForm.title,
          isActive: true,
          sortOrder: maxSortOrder + 1,
        },
      ]);
      setCreateForm({ position_key: "", title: "" });
      setShowCreate(false);
    } catch (error) {
      console.error("Failed to create position:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (position: PositionRow) => {
    setEditingId(position.id);
    setEditForm({ title: position.title, is_active: position.isActive });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setIsSubmitting(true);
    try {
      await onUpdate({ position_id: editingId, ...editForm });
      setPositions((prev) =>
        prev.map((d) =>
          d.id === editingId
            ? { ...d, title: editForm.title, isActive: editForm.is_active }
            : d
        )
      );
      setEditingId(null);
    } catch (error) {
      console.error("Failed to update position:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!showDeleteConfirm) return;
    setIsSubmitting(true);
    try {
      await onDelete({ position_id: showDeleteConfirm });
      setPositions((prev) => prev.filter((d) => d.id !== showDeleteConfirm));
      setShowDeleteConfirm(null);
    } catch (error) {
      console.error("Failed to delete position:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">Position Management</h1>
        <p className="text-muted-foreground">
          Add, update, or delete positions for {assignedCampus}
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Positions</CardTitle>
            <Button size="sm" onClick={() => setShowCreate(true)} className="flex items-center gap-2">
              <Plus className="w-4 h-4" /> Add Position
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {showCreate && (
            <form onSubmit={handleCreate} className="mb-6 p-4 border rounded-lg space-y-4">
              <h3 className="font-semibold">Create New Position</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm mb-2">Position Key</label>
                  <Input
                    value={createForm.position_key}
                    onChange={(e) => setCreateForm({ ...createForm, position_key: e.target.value })}
                    placeholder="e.g. president"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm mb-2">Title</label>
                  <Input
                    value={createForm.title}
                    onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                    placeholder="e.g. President"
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
              {positions.map((position) => (
                <TableRow key={position.id}>
                  <TableCell className="font-mono">{position.positionKey}</TableCell>
                  <TableCell>
                    {editingId === position.id ? (
                      <Input
                        value={editForm.title}
                        onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                        className="w-full"
                      />
                    ) : (
                      position.title
                    )}
                  </TableCell>
                  <TableCell>
                    {editingId === position.id ? (
                      <select
                        value={editForm.is_active.toString()}
                        onChange={(e) => setEditForm({ ...editForm, is_active: e.target.value === "true" })}
                        className="border rounded px-2 py-1"
                      >
                        <option value="true">Active</option>
                        <option value="false">Inactive</option>
                      </select>
                    ) : (
                      <Badge variant={position.isActive ? "active" : "inactive"}>
                        {position.isActive ? "Active" : "Inactive"}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {editingId === position.id ? (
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
                        <Button size="sm" variant="outline" onClick={() => handleEdit(position)}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setShowDeleteConfirm(position.id)}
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
                    <h3 className="font-semibold text-lg">Delete Position?</h3>
                    <p className="text-sm text-muted-foreground">This action cannot be undone</p>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mb-6">
                  Are you sure you want to delete this position?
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
