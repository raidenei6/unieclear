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

interface ClearanceType {
  type_id: number;
  type_name: string;
  description: string | null;
  is_active: boolean;
}

interface AdminClearanceTypesViewProps {
  initialClearanceTypes: ClearanceType[];
}

export function AdminClearanceTypesView({
  initialClearanceTypes,
}: AdminClearanceTypesViewProps) {
  const [clearanceTypes, setClearanceTypes] = useState<ClearanceType[]>(initialClearanceTypes);
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [newTypeName, setNewTypeName] = useState("");
  const [newTypeDescription, setNewTypeDescription] = useState("");
  const [editTypeName, setEditTypeName] = useState("");
  const [editTypeDescription, setEditTypeDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);

  const handleCreate = async () => {
    if (!newTypeName.trim()) {
      setError("Clearance type name is required");
      return;
    }

    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch("/api/admin/clearance-types", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type_name: newTypeName,
            description: newTypeDescription,
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.message || "Failed to create clearance type");
        }

        const data = await response.json();
        setClearanceTypes([...clearanceTypes, data.clearanceType]);
        setNewTypeName("");
        setNewTypeDescription("");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to create clearance type");
      }
    });
  };

  const handleUpdate = async (id: number) => {
    if (!editTypeName.trim()) {
      setError("Clearance type name is required");
      return;
    }

    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch(`/api/admin/clearance-types/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type_name: editTypeName,
            description: editTypeDescription,
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.message || "Failed to update clearance type");
        }

        const data = await response.json();
        setClearanceTypes(
          clearanceTypes.map((ct) => (ct.type_id === id ? data.clearanceType : ct))
        );
        setEditingId(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to update clearance type");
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
        const response = await fetch(`/api/admin/clearance-types/${showDeleteConfirm}`, {
          method: "DELETE",
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.message || "Failed to delete clearance type");
        }

        setClearanceTypes(clearanceTypes.filter((ct) => ct.type_id !== showDeleteConfirm));
        setShowDeleteConfirm(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to delete clearance type");
      }
    });
  };

  const startEdit = (clearanceType: ClearanceType) => {
    setEditingId(clearanceType.type_id);
    setEditTypeName(clearanceType.type_name);
    setEditTypeDescription(clearanceType.description || "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditTypeName("");
    setEditTypeDescription("");
  };

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-[#271900]">Clearance Types</h1>
        <p className="text-[#4a4452] mt-2">
          Manage clearance types that can be used when creating clearances
        </p>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Add New Clearance Type</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <label className="block text-sm font-medium text-[#4a4452] mb-2">
                Type Name
              </label>
              <Input
                placeholder="e.g., internal, graduating, non_graduating"
                value={newTypeName}
                onChange={(e) => setNewTypeName(e.target.value)}
              />
            </div>
            <div className="flex-2">
              <label className="block text-sm font-medium text-[#4a4452] mb-2">
                Description (optional)
              </label>
              <Input
                placeholder="Description of this clearance type"
                value={newTypeDescription}
                onChange={(e) => setNewTypeDescription(e.target.value)}
              />
            </div>
            <Button onClick={handleCreate} disabled={isPending}>
              <Plus className="w-4 h-4 mr-2" />
              Add Type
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
          <CardTitle>Existing Clearance Types</CardTitle>
        </CardHeader>
        <CardContent>
          {clearanceTypes.length === 0 ? (
            <p className="text-center text-[#4a4452] py-8">
              No clearance types yet. Add one above to get started.
            </p>
          ) : (
            <div className="space-y-3">
              {clearanceTypes.map((clearanceType) => (
                <div
                  key={clearanceType.type_id}
                  className="flex items-center gap-4 p-4 border border-[#e5e1ee] rounded-lg"
                >
                  {editingId === clearanceType.type_id ? (
                    <>
                      <div className="flex-1">
                        <Input
                          value={editTypeName}
                          onChange={(e) => setEditTypeName(e.target.value)}
                          placeholder="Type name"
                        />
                      </div>
                      <div className="flex-2">
                        <Input
                          value={editTypeDescription}
                          onChange={(e) => setEditTypeDescription(e.target.value)}
                          placeholder="Description"
                        />
                      </div>
                      <Button
                        size="sm"
                        onClick={() => handleUpdate(clearanceType.type_id)}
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
                          {clearanceType.type_name}
                        </p>
                        {clearanceType.description && (
                          <p className="text-sm text-[#4a4452]">
                            {clearanceType.description}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => startEdit(clearanceType)}
                          disabled={isPending}
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDelete(clearanceType.type_id)}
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
        title="Delete Clearance Type"
        message="Are you sure you want to delete this clearance type? This action cannot be undone."
        confirmText="Delete"
        variant="destructive"
        isSubmitting={isPending}
      />
    </div>
  );
}
