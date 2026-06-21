"use client";

import { useState, useEffect, useTransition } from "react";
import { ClipboardList, Edit, Plus, Trash2, X } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
import type { OfficeRequirement } from "@/types/eclearance";

interface OfficeRequirementsViewProps {
  officeName: string;
  requirements: OfficeRequirement[];
  onCreateRequirement: (
    title: string,
    description?: string
  ) => Promise<OfficeRequirement>;
  onUpdateRequirement: (
    id: number,
    title: string,
    description?: string
  ) => Promise<OfficeRequirement>;
  onDeleteRequirement: (id: number) => Promise<void>;
}

export function OfficeRequirementsView({
  officeName,
  requirements: initialRequirements,
  onCreateRequirement,
  onUpdateRequirement,
  onDeleteRequirement,
}: OfficeRequirementsViewProps) {
  const [requirements, setRequirements] = useState(initialRequirements);
  const [showRequirementModal, setShowRequirementModal] = useState(false);
  const [editingRequirement, setEditingRequirement] =
    useState<OfficeRequirement | null>(null);
  const [requirementTitle, setRequirementTitle] = useState("");
  const [requirementDescription, setRequirementDescription] = useState("");
  const [requirementError, setRequirementError] = useState<string | null>(null);
  const [isSaving, startTransition] = useTransition();

  useEffect(() => {
    setRequirements(initialRequirements);
  }, [initialRequirements]);

  const openCreateRequirement = () => {
    setEditingRequirement(null);
    setRequirementTitle("");
    setRequirementDescription("");
    setRequirementError(null);
    setShowRequirementModal(true);
  };

  const openEditRequirement = (req: OfficeRequirement) => {
    setEditingRequirement(req);
    setRequirementTitle(req.title);
    setRequirementDescription(req.description);
    setRequirementError(null);
    setShowRequirementModal(true);
  };

  const handleSaveRequirement = () => {
    setRequirementError(null);
    if (!requirementTitle.trim()) {
      setRequirementError("Title is required.");
      return;
    }
    startTransition(async () => {
      try {
        if (editingRequirement) {
          const updated = await onUpdateRequirement(
            editingRequirement.id,
            requirementTitle.trim(),
            requirementDescription.trim()
          );
          setRequirements((prev) =>
            prev.map((r) => (r.id === updated.id ? updated : r))
          );
        } else {
          const created = await onCreateRequirement(
            requirementTitle.trim(),
            requirementDescription.trim()
          );
          setRequirements((prev) => [created, ...prev]);
        }
        setShowRequirementModal(false);
        setEditingRequirement(null);
      } catch (err) {
        setRequirementError(
          err instanceof Error ? err.message : "Failed to save requirement."
        );
      }
    });
  };

  const handleDeleteRequirement = (req: OfficeRequirement) => {
    if (
      !confirm(`Delete requirement "${req.title}"? Students will no longer see it.`)
    ) {
      return;
    }
    startTransition(async () => {
      try {
        await onDeleteRequirement(req.id);
        setRequirements((prev) => prev.filter((r) => r.id !== req.id));
      } catch (err) {
        setRequirementError(
          err instanceof Error ? err.message : "Failed to delete requirement."
        );
      }
    });
  };

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">
          Requirements
        </h1>
        <p className="text-muted-foreground">
          Manage requirements sent to all students of {officeName}
        </p>
      </div>

      <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden">
        <div className="p-6 border-b border-[#ffdea7] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-[#4b1d8f]" />
            <h3 className="font-bold text-[#271900] text-lg">Requirements</h3>
            <span className="text-sm text-[#4a4452]">
              sent to all students of {officeName}
            </span>
          </div>
          <Button
            onClick={openCreateRequirement}
            disabled={isSaving}
            className="px-4 py-2 text-sm font-bold bg-[#330070] text-white hover:bg-[#4b1d8f] rounded-lg shadow-sm"
          >
            <Plus className="h-4 w-4 mr-2" />
            New Requirement
          </Button>
        </div>
        {requirementError && !showRequirementModal && (
          <p className="px-6 pt-4 text-sm text-error">{requirementError}</p>
        )}
        {requirements.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-[#4a4452]">
            No requirements yet. Create one to notify all students of {officeName}.
          </p>
        ) : (
          <ul className="divide-y divide-[#ffdea7]">
            {requirements.map((req) => (
              <li
                key={req.id}
                className="px-6 py-4 flex items-start justify-between gap-4 hover:bg-[#fff2e1] transition-colors"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[#271900]">{req.title}</p>
                  {req.description && (
                    <p className="text-sm text-[#4a4452] mt-1 whitespace-pre-wrap">
                      {req.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEditRequirement(req)}
                    disabled={isSaving}
                    className="p-2 text-[#4a4452] hover:bg-[#ffdea7] rounded-full"
                    title="Edit requirement"
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteRequirement(req)}
                    disabled={isSaving}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-full"
                    title="Delete requirement"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {showRequirementModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={() => setShowRequirementModal(false)}>
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-[#7b7483]" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 bg-[#4b1d8f] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <ClipboardList className="h-5 w-5" />
                <h3 className="font-bold">
                  {editingRequirement ? "Edit Requirement" : "New Requirement"}
                </h3>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowRequirementModal(false)}
                className="p-1 hover:bg-white/20 rounded-full transition-colors text-white"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="p-6 space-y-4">
              {requirementError && (
                <p className="text-sm text-error text-center">{requirementError}</p>
              )}
              <div>
                <label className="block text-sm mb-2 font-medium text-[#271900]">
                  Title *
                </label>
                <Input
                  value={requirementTitle}
                  onChange={(e) => setRequirementTitle(e.target.value)}
                  placeholder="e.g. Return all borrowed books"
                  maxLength={200}
                />
              </div>
              <div>
                <label className="block text-sm mb-2 font-medium text-[#271900]">
                  Description
                </label>
                <textarea
                  className="w-full px-3 py-2 bg-input-background border border-input rounded outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 resize-none"
                  rows={4}
                  value={requirementDescription}
                  onChange={(e) => setRequirementDescription(e.target.value)}
                  placeholder="Details students need to know to clear this office..."
                  maxLength={4000}
                />
              </div>
            </div>
            <div className="px-6 py-4 bg-[#fff2e1] border-t border-[#ffdea7] flex justify-end gap-3">
              <Button
                variant="outline"
                onClick={() => setShowRequirementModal(false)}
                disabled={isSaving}
                className="px-4 py-2 text-sm font-bold text-[#4a4452] hover:bg-[#ffdea7] rounded-lg"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSaveRequirement}
                disabled={isSaving}
                className="px-6 py-2 text-sm font-bold bg-[#330070] text-white hover:bg-[#4b1d8f] rounded-lg shadow-sm"
              >
                {isSaving ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
