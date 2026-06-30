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

interface PostgraduateEducationTitle {
  id: number;
  title: string;
  created_at: string;
  updated_at: string;
}

interface AdminPostgraduateEducationViewProps {
  initialPostgraduateEducationTitles: PostgraduateEducationTitle[];
}

export function AdminPostgraduateEducationView({
  initialPostgraduateEducationTitles,
}: AdminPostgraduateEducationViewProps) {
  const [postgraduateEducationTitles, setPostgraduateEducationTitles] = useState<PostgraduateEducationTitle[]>(
    initialPostgraduateEducationTitles
  );
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);

  const handleCreate = async () => {
    if (!newTitle.trim()) {
      setError("Postgraduate education title is required");
      return;
    }

    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch("/api/admin/postgraduate-education", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: newTitle,
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.message || "Failed to create postgraduate education title");
        }

        const data = await response.json();
        setPostgraduateEducationTitles([...postgraduateEducationTitles, data.postgraduateEducationTitle]);
        setNewTitle("");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to create postgraduate education title");
      }
    });
  };

  const handleUpdate = async (id: number) => {
    if (!editTitle.trim()) {
      setError("Postgraduate education title is required");
      return;
    }

    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch(`/api/admin/postgraduate-education/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: editTitle,
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.message || "Failed to update postgraduate education title");
        }

        const data = await response.json();
        setPostgraduateEducationTitles(
          postgraduateEducationTitles.map((pet) =>
            pet.id === id ? data.postgraduateEducationTitle : pet
          )
        );
        setEditingId(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to update postgraduate education title");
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
        const response = await fetch(`/api/admin/postgraduate-education/${showDeleteConfirm}`, {
          method: "DELETE",
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.message || "Failed to delete postgraduate education title");
        }

        setPostgraduateEducationTitles(postgraduateEducationTitles.filter((pet) => pet.id !== showDeleteConfirm));
        setShowDeleteConfirm(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to delete postgraduate education title");
      }
    });
  };

  const startEdit = (postgraduateEducationTitle: PostgraduateEducationTitle) => {
    setEditingId(postgraduateEducationTitle.id);
    setEditTitle(postgraduateEducationTitle.title);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditTitle("");
  };

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-[#271900]">Postgraduate Education Titles</h1>
        <p className="text-[#4a4452] mt-2">
          Manage postgraduate education titles (e.g., Dr., Engr., Prof.) for staff and students
        </p>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Add New Postgraduate Education Title</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <label className="block text-sm font-medium text-[#4a4452] mb-2">
                Title
              </label>
              <Input
                placeholder="e.g., Dr., Engr., Prof."
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
            </div>
            <Button onClick={handleCreate} disabled={isPending}>
              <Plus className="w-4 h-4 mr-2" />
              Add Title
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
          <CardTitle>Existing Postgraduate Education Titles</CardTitle>
        </CardHeader>
        <CardContent>
          {postgraduateEducationTitles.length === 0 ? (
            <p className="text-center text-[#4a4452] py-8">
              No postgraduate education titles yet. Add one above to get started.
            </p>
          ) : (
            <div className="space-y-3">
              {postgraduateEducationTitles.map((postgraduateEducationTitle) => (
                <div
                  key={postgraduateEducationTitle.id}
                  className="flex items-center gap-4 p-4 border border-[#e5e1ee] rounded-lg"
                >
                  {editingId === postgraduateEducationTitle.id ? (
                    <>
                      <div className="flex-1">
                        <Input
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="Title"
                        />
                      </div>
                      <Button
                        size="sm"
                        onClick={() => handleUpdate(postgraduateEducationTitle.id)}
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
                          {postgraduateEducationTitle.title}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => startEdit(postgraduateEducationTitle)}
                          disabled={isPending}
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDelete(postgraduateEducationTitle.id)}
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
        title="Delete Postgraduate Education Title"
        message="Are you sure you want to delete this postgraduate education title? This action cannot be undone."
        confirmText="Delete"
        variant="destructive"
        isSubmitting={isPending}
      />
    </div>
  );
}
