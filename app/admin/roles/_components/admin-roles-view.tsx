"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2, Edit2, Save, X } from "lucide-react";
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
import { ConfirmationDialog } from "@/components/shared/eclearance/ConfirmationDialog";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";

interface Designation {
  designation_id: number;
  designation_key: string;
  display_name: string;
  description: string | null;
  is_active: boolean;
}

interface AdminRolesViewProps {
  initialDesignations: Designation[];
}

export function AdminRolesView({
  initialDesignations,
}: AdminRolesViewProps) {
  const [designations, setDesignations] = useState<Designation[]>(initialDesignations);
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [newDesignationKey, setNewDesignationKey] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [editDesignationKey, setEditDesignationKey] = useState("");
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);

  const handleCreate = async () => {
    if (!newDesignationKey.trim()) {
      setError("Designation key is required");
      return;
    }
    if (!newDisplayName.trim()) {
      setError("Display name is required");
      return;
    }

    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch("/api/admin/designations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            designation_key: newDesignationKey,
            display_name: newDisplayName,
            description: newDescription,
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.message || "Failed to create designation");
        }

        const data = await response.json();
        setDesignations([...designations, data.designation]);
        setNewDesignationKey("");
        setNewDisplayName("");
        setNewDescription("");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to create designation");
      }
    });
  };

  const handleUpdate = async (id: number) => {
    if (!editDesignationKey.trim()) {
      setError("Designation key is required");
      return;
    }
    if (!editDisplayName.trim()) {
      setError("Display name is required");
      return;
    }

    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch(`/api/admin/designations/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            designation_key: editDesignationKey,
            display_name: editDisplayName,
            description: editDescription,
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.message || "Failed to update designation");
        }

        const data = await response.json();
        setDesignations(
          designations.map((d) => (d.designation_id === id ? data.designation : d))
        );
        setEditingId(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to update designation");
      }
    });
  };

  const handleDelete = async (id: number) => {
    setShowDeleteConfirm(id);
  };

  const handleConfirmDelete = async () => {
    if (!showDeleteConfirm) return;

    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch(`/api/admin/designations/${showDeleteConfirm}`, {
          method: "DELETE",
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.message || "Failed to delete designation");
        }

        setDesignations(designations.filter((d) => d.designation_id !== showDeleteConfirm));
        setShowDeleteConfirm(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to delete designation");
      }
    });
  };

  const startEdit = (designation: Designation) => {
    setEditingId(designation.designation_id);
    setEditDesignationKey(designation.designation_key);
    setEditDisplayName(designation.display_name);
    setEditDescription(designation.description || "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditDesignationKey("");
    setEditDisplayName("");
    setEditDescription("");
  };

  return (
    <div className="p-3 sm:p-4 md:p-6 lg:p-8">
      <div className="mb-4 sm:mb-6 md:mb-8">
        <h1 className="text-base sm:text-lg md:text-xl lg:text-2xl font-bold text-[#271900]">Designations</h1>
        <p className="text-xs sm:text-sm text-[#4a4452] mt-1 sm:mt-2">
          Manage job designations that can be assigned when creating users
        </p>
      </div>

      <Card className="mb-4 sm:mb-6">
        <CardHeader className="pb-3 sm:pb-4">
          <CardTitle className="text-base sm:text-lg">Add New Designation</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 items-stretch sm:items-end">
            <div className="flex-1">
              <label className="block text-xs sm:text-sm font-medium text-[#4a4452] mb-1 sm:mb-2">
                Designation Key
              </label>
              <Input
                placeholder="e.g., head, director, staff"
                value={newDesignationKey}
                onChange={(e) => setNewDesignationKey(e.target.value)}
              />
            </div>
            <div className="flex-1">
              <label className="block text-xs sm:text-sm font-medium text-[#4a4452] mb-1 sm:mb-2">
                Display Name
              </label>
              <Input
                placeholder="e.g., Head, Director, Staff"
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
              />
            </div>
            <div className="flex-1 sm:flex-2">
              <label className="block text-xs sm:text-sm font-medium text-[#4a4452] mb-1 sm:mb-2">
                Description (optional)
              </label>
              <Input
                placeholder="Description of this designation"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
              />
            </div>
            <Button onClick={handleCreate} disabled={isPending} className="sm:w-auto">
              <Plus className="w-4 h-4 mr-2" />
              Add Designation
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="mb-6 p-4 bg-error/10 border border-error rounded-lg">
          <p className="text-sm text-error">{error}</p>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Existing Designations</CardTitle>
        </CardHeader>
        <CardContent>
          {designations.length === 0 ? (
            <p className="text-center text-[#4a4452] py-8">
              No designations yet. Add one above to get started.
            </p>
          ) : (
            <div className="space-y-3">
              {designations.map((designation) => (
                <div
                  key={designation.designation_id}
                  className="flex items-center gap-4 p-4 border border-[#e5e1ee] rounded-lg"
                >
                  {editingId === designation.designation_id ? (
                    <>
                      <div className="flex-1">
                        <Input
                          value={editDesignationKey}
                          onChange={(e) => setEditDesignationKey(e.target.value)}
                          placeholder="Designation key"
                        />
                      </div>
                      <div className="flex-1">
                        <Input
                          value={editDisplayName}
                          onChange={(e) => setEditDisplayName(e.target.value)}
                          placeholder="Display name"
                        />
                      </div>
                      <div className="flex-2">
                        <Input
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          placeholder="Description"
                        />
                      </div>
                      <Button
                        size="sm"
                        onClick={() => handleUpdate(designation.designation_id)}
                        disabled={isPending}
                      >
                        <Save className="w-4 h-4" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={cancelEdit}>
                        <X className="w-4 h-4" />
                      </Button>
                    </>
                  ) : (
                    <>
                      <div className="flex-1">
                        <p className="font-semibold text-[#271900]">
                          {designation.display_name}
                        </p>
                        <p className="text-sm text-[#4a4452]">
                          {designation.designation_key}
                        </p>
                        {designation.description && (
                          <p className="text-sm text-[#4a4452]">
                            {designation.description}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => startEdit(designation)}
                          disabled={isPending}
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDelete(designation.designation_id)}
                          disabled={isPending}
                        >
                          <Trash2 className="w-4 h-4 text-error" />
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmationDialog
        isOpen={!!showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Designation"
        message="Are you sure you want to delete this designation? This action cannot be undone."
        confirmText="Delete"
        variant="destructive"
        isSubmitting={isPending}
      />
    </div>
  );
}
