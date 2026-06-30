"use client";

import { useState, useEffect } from "react";
import { Plus, Edit, Trash2, ToggleLeft, ToggleRight } from "lucide-react";
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
import { ConfirmationDialog } from "@/components/shared/eclearance/ConfirmationDialog";
import { BisuLoadingSpinner } from "@/components/shared/eclearance/BisuLoadingSpinner";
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
import {
  listExecutiveBoardRequirements,
  createExecutiveBoardRequirement,
  updateExecutiveBoardRequirement,
  deleteExecutiveBoardRequirement,
} from "@/lib/actions/executive-board-requirements-actions";

interface Requirement {
  id: number;
  title: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
}

export default function ExecutiveBoardRequirementsPage() {
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingRequirement, setEditingRequirement] = useState<Requirement | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);

  useEffect(() => {
    fetchRequirements();
  }, []);

  const fetchRequirements = async () => {
    try {
      const data = await listExecutiveBoardRequirements();
      setRequirements(data);
    } catch (error) {
      console.error("Failed to fetch requirements:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingRequirement(null);
    setTitle("");
    setDescription("");
    setShowModal(true);
  };

  const handleEdit = (requirement: Requirement) => {
    setEditingRequirement(requirement);
    setTitle(requirement.title);
    setDescription(requirement.description || "");
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    setShowDeleteConfirm(id);
  };

  const handleConfirmDelete = async () => {
    if (!showDeleteConfirm) return;

    try {
      await deleteExecutiveBoardRequirement(showDeleteConfirm);
      await fetchRequirements();
      setShowDeleteConfirm(null);
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to delete requirement");
    }
  };

  const handleToggleActive = async (requirement: Requirement) => {
    try {
      await updateExecutiveBoardRequirement({
        id: requirement.id,
        title: requirement.title,
        description: requirement.description || undefined,
        isActive: !requirement.isActive,
      });
      await fetchRequirements();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to update requirement");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      if (editingRequirement) {
        await updateExecutiveBoardRequirement({
          id: editingRequirement.id,
          title,
          description: description || undefined,
        });
      } else {
        await createExecutiveBoardRequirement({
          title,
          description: description || undefined,
        });
      }
      setShowModal(false);
      setTitle("");
      setDescription("");
      setEditingRequirement(null);
      await fetchRequirements();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to save requirement");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="font-heading text-2xl font-semibold">Requirements</h2>
        <Button onClick={handleCreate}>
          <Plus className="h-4 w-4 mr-2" />
          Add Requirement
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="text-center py-12">
              <BisuLoadingSpinner text="Loading..." />
            </div>
          ) : requirements.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No requirements yet. Click "Add Requirement" to create one.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requirements.map((requirement) => (
                  <TableRow key={requirement.id}>
                    <TableCell className="font-medium">{requirement.title}</TableCell>
                    <TableCell className="max-w-md truncate">
                      {requirement.description || "—"}
                    </TableCell>
                    <TableCell>
                      {requirement.isActive ? (
                        <span className="px-2 py-1 rounded-full text-xs bg-green-100 text-green-700">
                          Active
                        </span>
                      ) : (
                        <span className="px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-700">
                          Inactive
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(requirement.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggleActive(requirement)}
                          title={requirement.isActive ? "Deactivate" : "Activate"}
                        >
                          {requirement.isActive ? (
                            <ToggleRight className="h-5 w-5 text-green-600" />
                          ) : (
                            <ToggleLeft className="h-5 w-5 text-gray-400" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(requirement)}
                          title="Edit"
                        >
                          <Edit className="h-5 w-5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(requirement.id)}
                          title="Delete"
                          className="text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="h-5 w-5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full">
            <CardHeader>
              <CardTitle>
                {editingRequirement ? "Edit Requirement" : "Add Requirement"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Title *</label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Enter requirement title"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Description</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Enter requirement description"
                    className="w-full border rounded-lg p-3 min-h-[100px]"
                  />
                </div>
                <div className="flex gap-3 pt-4">
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1"
                  >
                    {isSubmitting
                      ? "Saving..."
                      : editingRequirement
                      ? "Update"
                      : "Create"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowModal(false);
                      setTitle("");
                      setDescription("");
                      setEditingRequirement(null);
                    }}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      <ConfirmationDialog
        isOpen={!!showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Requirement"
        message="Are you sure you want to delete this requirement? This action cannot be undone."
        confirmText="Delete"
        variant="destructive"
        isSubmitting={isSubmitting}
      />
    </div>
  );
}
