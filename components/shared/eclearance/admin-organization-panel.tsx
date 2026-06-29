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
import type { OrganizationRow } from "@/lib/supabase/queries";

interface AdminOrganizationPanelProps {
  initialOrganizations: OrganizationRow[];
  onCreate: (data: { organization_code: string; title: string; description?: string; sort_order?: number }) => Promise<number>;
  onUpdate: (data: { organization_id: number; title?: string; description?: string; is_active?: boolean; sort_order?: number }) => Promise<void>;
  onDelete: (data: { organization_id: number }) => Promise<void>;
  onDeleteAll: () => Promise<void>;
}

export function AdminOrganizationPanel({
  initialOrganizations,
  onCreate,
  onUpdate,
  onDelete,
  onDeleteAll,
}: AdminOrganizationPanelProps) {
  const [organizations, setOrganizations] = useState(initialOrganizations);
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);
  const [showDeleteAllConfirm, setShowDeleteAllConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [createForm, setCreateForm] = useState({ organization_code: "", title: "", description: "" });
  const [editForm, setEditForm] = useState({ title: "", description: "", is_active: true });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const maxSortOrder = organizations.length > 0 ? Math.max(...organizations.map((o) => o.sortOrder)) : 0;
      const newId = await onCreate({ ...createForm, sort_order: maxSortOrder + 1 });
      setOrganizations((prev) => [
        ...prev,
        {
          id: newId,
          organizationCode: createForm.organization_code,
          title: createForm.title,
          description: createForm.description || null,
          isActive: true,
          sortOrder: maxSortOrder + 1,
        },
      ]);
      setCreateForm({ organization_code: "", title: "", description: "" });
      setShowCreate(false);
    } catch (error) {
      console.error("Failed to create organization:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (organization: OrganizationRow) => {
    setEditingId(organization.id);
    setEditForm({ title: organization.title, description: organization.description || "", is_active: organization.isActive });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setIsSubmitting(true);
    try {
      await onUpdate({ organization_id: editingId, ...editForm });
      setOrganizations((prev) =>
        prev.map((o) =>
          o.id === editingId
            ? { ...o, title: editForm.title, description: editForm.description || null, isActive: editForm.is_active }
            : o
        )
      );
      setEditingId(null);
    } catch (error) {
      console.error("Failed to update organization:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteAll = async () => {
    setIsSubmitting(true);
    try {
      await onDeleteAll();
      setOrganizations([]);
      setShowDeleteAllConfirm(false);
    } catch (error) {
      console.error("Failed to delete all organizations:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!showDeleteConfirm) return;
    setIsSubmitting(true);
    try {
      await onDelete({ organization_id: showDeleteConfirm });
      setOrganizations((prev) => prev.filter((o) => o.id !== showDeleteConfirm));
      setShowDeleteConfirm(null);
    } catch (error) {
      console.error("Failed to delete organization:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Organizations</CardTitle>
          <div className="flex gap-2">
            {organizations.length > 0 && (
              <Button size="sm" variant="destructive" onClick={() => setShowDeleteAllConfirm(true)} className="flex items-center gap-2">
                <Trash2 className="w-4 h-4" /> Delete All
              </Button>
            )}
            <Button size="sm" onClick={() => setShowCreate(true)} className="flex items-center gap-2">
              <Plus className="w-4 h-4" /> Add Organization
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {showCreate && (
          <form onSubmit={handleCreate} className="mb-6 p-4 border rounded-lg space-y-4">
            <h3 className="font-semibold">Create New Organization</h3>
            <div>
              <label className="block text-sm mb-2">Organization Code</label>
              <Input
                value={createForm.organization_code}
                onChange={(e) => setCreateForm({ ...createForm, organization_code: e.target.value.toUpperCase().replace(/\s+/g, "_") })}
                placeholder="e.g. YTAB"
                required
              />
            </div>
            <div>
              <label className="block text-sm mb-2">Organization Name</label>
              <Input
                value={createForm.title}
                onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                placeholder="e.g. Youth for Truth and Action Brigade"
                required
              />
            </div>
            <div>
              <label className="block text-sm mb-2">Description (Optional)</label>
              <Input
                value={createForm.description}
                onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                placeholder="e.g. Student organization for campus activities"
              />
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
              <TableHead>Code</TableHead>
              <TableHead>Organization Name</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {organizations.map((organization) => (
              <TableRow key={organization.id}>
                <TableCell>
                  {editingId === organization.id ? (
                    <Input
                      value={editForm.title}
                      onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                      className="w-full"
                    />
                  ) : (
                    <span className="font-mono text-sm">{organization.organizationCode}</span>
                  )}
                </TableCell>
                <TableCell>
                  {editingId === organization.id ? (
                    <Input
                      value={editForm.title}
                      onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                      className="w-full"
                    />
                  ) : (
                    organization.title
                  )}
                </TableCell>
                <TableCell>
                  {editingId === organization.id ? (
                    <Input
                      value={editForm.description}
                      onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                      className="w-full"
                    />
                  ) : (
                    <span className="text-sm text-muted-foreground">{organization.description || "—"}</span>
                  )}
                </TableCell>
                <TableCell>
                  {editingId === organization.id ? (
                    <select
                      value={editForm.is_active.toString()}
                      onChange={(e) => setEditForm({ ...editForm, is_active: e.target.value === "true" })}
                      className="border rounded px-2 py-1"
                    >
                      <option value="true">Active</option>
                      <option value="false">Inactive</option>
                    </select>
                  ) : (
                    <Badge variant={organization.isActive ? "active" : "inactive"}>
                      {organization.isActive ? "Active" : "Inactive"}
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {editingId === organization.id ? (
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
                      <Button size="sm" variant="outline" onClick={() => handleEdit(organization)}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setShowDeleteConfirm(organization.id)}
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

        {showDeleteAllConfirm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-background rounded-lg p-6 max-w-md w-full mx-4 shadow-lg">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-destructive/10 rounded-full flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6 text-destructive" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">Delete All Organizations?</h3>
                  <p className="text-sm text-muted-foreground">This action cannot be undone</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                Are you sure you want to delete all {organizations.length} organizations?
              </p>
              <div className="flex gap-3 justify-end">
                <Button variant="outline" onClick={() => setShowDeleteAllConfirm(false)}>
                  Cancel
                </Button>
                <Button variant="destructive" onClick={handleDeleteAll} disabled={isSubmitting}>
                  {isSubmitting ? "Deleting..." : "Delete All"}
                </Button>
              </div>
            </div>
          </div>
        )}

        {showDeleteConfirm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-background rounded-lg p-6 max-w-md w-full mx-4 shadow-lg">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-destructive/10 rounded-full flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6 text-destructive" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">Delete Organization?</h3>
                  <p className="text-sm text-muted-foreground">This action cannot be undone</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                Are you sure you want to delete this organization?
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
