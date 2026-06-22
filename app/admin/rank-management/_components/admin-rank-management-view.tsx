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

interface RankRow {
  id: number;
  rankKey: string;
  title: string;
  isActive: boolean;
  sortOrder: number;
}

interface AdminRankManagementViewProps {
  initialRanks: RankRow[];
  assignedCampus: string;
  onCreate: (data: { rank_key: string; title: string; sort_order?: number }) => Promise<void>;
  onUpdate: (data: { rank_id: number; title?: string; is_active?: boolean; sort_order?: number }) => Promise<void>;
  onDelete: (data: { rank_id: number }) => Promise<void>;
}

export function AdminRankManagementView({
  initialRanks,
  assignedCampus,
  onCreate,
  onUpdate,
  onDelete,
}: AdminRankManagementViewProps) {
  const [ranks, setRanks] = useState(initialRanks);
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [createForm, setCreateForm] = useState({ rank_key: "", title: "" });
  const [editForm, setEditForm] = useState({ title: "", is_active: true });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const maxSortOrder = ranks.length > 0 ? Math.max(...ranks.map((d) => d.sortOrder)) : 0;
      await onCreate({ ...createForm, sort_order: maxSortOrder + 1 });
      setRanks((prev) => [
        ...prev,
        {
          id: Date.now(),
          rankKey: createForm.rank_key,
          title: createForm.title,
          isActive: true,
          sortOrder: maxSortOrder + 1,
        },
      ]);
      setCreateForm({ rank_key: "", title: "" });
      setShowCreate(false);
    } catch (error) {
      console.error("Failed to create rank:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (rank: RankRow) => {
    setEditingId(rank.id);
    setEditForm({ title: rank.title, is_active: rank.isActive });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setIsSubmitting(true);
    try {
      await onUpdate({ rank_id: editingId, ...editForm });
      setRanks((prev) =>
        prev.map((d) =>
          d.id === editingId
            ? { ...d, title: editForm.title, isActive: editForm.is_active }
            : d
        )
      );
      setEditingId(null);
    } catch (error) {
      console.error("Failed to update rank:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!showDeleteConfirm) return;
    setIsSubmitting(true);
    try {
      await onDelete({ rank_id: showDeleteConfirm });
      setRanks((prev) => prev.filter((d) => d.id !== showDeleteConfirm));
      setShowDeleteConfirm(null);
    } catch (error) {
      console.error("Failed to delete rank:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">Rank Management</h1>
        <p className="text-muted-foreground">
          Add, update, or delete ranks for {assignedCampus}
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Ranks</CardTitle>
            <Button size="sm" onClick={() => setShowCreate(true)} className="flex items-center gap-2">
              <Plus className="w-4 h-4" /> Add Rank
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {showCreate && (
            <form onSubmit={handleCreate} className="mb-6 p-4 border rounded-lg space-y-4">
              <h3 className="font-semibold">Create New Rank</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm mb-2">Rank Key</label>
                  <Input
                    value={createForm.rank_key}
                    onChange={(e) => setCreateForm({ ...createForm, rank_key: e.target.value })}
                    placeholder="e.g. senior"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm mb-2">Title</label>
                  <Input
                    value={createForm.title}
                    onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                    placeholder="e.g. Senior"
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
              {ranks.map((rank) => (
                <TableRow key={rank.id}>
                  <TableCell className="font-mono">{rank.rankKey}</TableCell>
                  <TableCell>
                    {editingId === rank.id ? (
                      <Input
                        value={editForm.title}
                        onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                        className="w-full"
                      />
                    ) : (
                      rank.title
                    )}
                  </TableCell>
                  <TableCell>
                    {editingId === rank.id ? (
                      <select
                        value={editForm.is_active.toString()}
                        onChange={(e) => setEditForm({ ...editForm, is_active: e.target.value === "true" })}
                        className="border rounded px-2 py-1"
                      >
                        <option value="true">Active</option>
                        <option value="false">Inactive</option>
                      </select>
                    ) : (
                      <Badge variant={rank.isActive ? "active" : "inactive"}>
                        {rank.isActive ? "Active" : "Inactive"}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {editingId === rank.id ? (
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
                        <Button size="sm" variant="outline" onClick={() => handleEdit(rank)}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setShowDeleteConfirm(rank.id)}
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
                    <h3 className="font-semibold text-lg">Delete Rank?</h3>
                    <p className="text-sm text-muted-foreground">This action cannot be undone</p>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mb-6">
                  Are you sure you want to delete this rank?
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
