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
import type { OfficeRow } from "@/lib/supabase/queries";

interface AdminOfficesMasterPanelProps {
  initialOffices: OfficeRow[];
  onCreate: (data: { office_key: string; title: string; sort_order?: number }) => Promise<void>;
  onUpdate: (data: { office_id: number; title?: string; is_active?: boolean; sort_order?: number }) => Promise<void>;
  onDelete: (data: { office_id: number }) => Promise<void>;
}

export function AdminOfficesMasterPanel({
  initialOffices,
  onCreate,
  onUpdate,
  onDelete,
}: AdminOfficesMasterPanelProps) {
  const [offices, setOffices] = useState(initialOffices);
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [createForm, setCreateForm] = useState({ office_key: "", title: "", sort_order: 0 });
  const [editForm, setEditForm] = useState({ title: "", is_active: true, sort_order: 0 });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await onCreate(createForm);
      setOffices((prev) => [
        ...prev,
        {
          id: Date.now(),
          officeKey: createForm.office_key,
          title: createForm.title,
          isActive: true,
          sortOrder: createForm.sort_order ?? 0,
        },
      ]);
      setCreateForm({ office_key: "", title: "", sort_order: 0 });
      setShowCreate(false);
    } catch (error) {
      console.error("Failed to create office:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (office: OfficeRow) => {
    setEditingId(office.id);
    setEditForm({ title: office.title, is_active: office.isActive, sort_order: office.sortOrder });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setIsSubmitting(true);
    try {
      await onUpdate({ office_id: editingId, ...editForm });
      setOffices((prev) =>
        prev.map((o) =>
          o.id === editingId
            ? { ...o, title: editForm.title, isActive: editForm.is_active, sortOrder: editForm.sort_order }
            : o
        )
      );
      setEditingId(null);
    } catch (error) {
      console.error("Failed to update office:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!showDeleteConfirm) return;
    setIsSubmitting(true);
    try {
      await onDelete({ office_id: showDeleteConfirm });
      setOffices((prev) => prev.filter((o) => o.id !== showDeleteConfirm));
      setShowDeleteConfirm(null);
    } catch (error) {
      console.error("Failed to delete office:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Master Offices</CardTitle>
          <Button size="sm" onClick={() => setShowCreate(true)} className="flex items-center gap-2">
            <Plus className="w-4 h-4" /> Add Office
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {showCreate && (
          <form onSubmit={handleCreate} className="mb-6 p-4 border rounded-lg space-y-4">
            <h3 className="font-semibold">Create New Office</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm mb-2">Office Key</label>
                <Input
                  value={createForm.office_key}
                  onChange={(e) => setCreateForm({ ...createForm, office_key: e.target.value })}
                  placeholder="e.g. library"
                  required
                />
              </div>
              <div>
                <label className="block text-sm mb-2">Title</label>
                <Input
                  value={createForm.title}
                  onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                  placeholder="e.g. Library"
                  required
                />
              </div>
              <div>
                <label className="block text-sm mb-2">Sort Order</label>
                <Input
                  type="number"
                  value={createForm.sort_order}
                  onChange={(e) => setCreateForm({ ...createForm, sort_order: parseInt(e.target.value) || 0 })}
                  min="0"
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
              <TableHead>Order</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {offices.map((office) => (
              <TableRow key={office.id}>
                <TableCell className="font-mono">{office.officeKey}</TableCell>
                <TableCell>
                  {editingId === office.id ? (
                    <Input
                      value={editForm.title}
                      onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                      className="w-full"
                    />
                  ) : (
                    office.title
                  )}
                </TableCell>
                <TableCell>
                  {editingId === office.id ? (
                    <select
                      value={editForm.is_active.toString()}
                      onChange={(e) => setEditForm({ ...editForm, is_active: e.target.value === "true" })}
                      className="border rounded px-2 py-1"
                    >
                      <option value="true">Active</option>
                      <option value="false">Inactive</option>
                    </select>
                  ) : (
                    <Badge variant={office.isActive ? "active" : "inactive"}>
                      {office.isActive ? "Active" : "Inactive"}
                    </Badge>
                  )}
                </TableCell>
                <TableCell>
                  {editingId === office.id ? (
                    <Input
                      type="number"
                      value={editForm.sort_order}
                      onChange={(e) => setEditForm({ ...editForm, sort_order: parseInt(e.target.value) || 0 })}
                      min="0"
                      className="w-20"
                    />
                  ) : (
                    office.sortOrder
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {editingId === office.id ? (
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
                      <Button size="sm" variant="outline" onClick={() => handleEdit(office)}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setShowDeleteConfirm(office.id)}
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
                  <h3 className="font-semibold text-lg">Delete Office?</h3>
                  <p className="text-sm text-muted-foreground">This action cannot be undone</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                Are you sure you want to delete this office? This may affect clearance templates that
                reference it.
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
  );
}
