"use client";

import { useState } from "react";
import { Plus, Trash2, ChevronUp, ChevronDown, AlertTriangle } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
import { Select } from "@/components/shared/eclearance/Select";
import type { ClearanceTemplateRow, OfficeRow } from "@/lib/supabase/queries";

interface AdminClearanceTemplatePanelProps {
  initialTemplates: ClearanceTemplateRow[];
  offices: OfficeRow[];
  onUpdate: (data: {
    clearance_type: "internal" | "graduating" | "non_graduating";
    roles: Array<{ office_key: string; title_override?: string; sort_order: number }>;
  }) => Promise<void>;
}

const TYPE_LABELS: Record<string, string> = {
  internal: "Internal",
  graduating: "Graduating",
  non_graduating: "Non-Graduating",
};

export function AdminClearanceTemplatePanel({
  initialTemplates,
  offices,
  onUpdate,
}: AdminClearanceTemplatePanelProps) {
  const [selectedType, setSelectedType] = useState<"internal" | "graduating" | "non_graduating">("internal");
  const [templates, setTemplates] = useState(initialTemplates);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);

  const typeTemplates = templates.filter((t) => t.clearanceType === selectedType);
  const sortedTemplates = [...typeTemplates].sort((a, b) => a.sortOrder - b.sortOrder);

  const handleAddRole = () => {
    const maxSort = sortedTemplates.length > 0 ? Math.max(...sortedTemplates.map((t) => t.sortOrder)) : 0;
    setTemplates((prev) => [
      ...prev,
      {
        id: Date.now(),
        campusId: 0,
        clearanceType: selectedType,
        officeKey: "",
        titleOverride: "",
        sortOrder: maxSort + 1,
      },
    ]);
  };

  const handleRemoveRole = (id: number) => {
    setTemplates((prev) => prev.filter((t) => t.id !== id));
  };

  const handleRoleChange = (id: number, field: string, value: string | number) => {
    setTemplates((prev) =>
      prev.map((t) => (t.id === id ? { ...t, [field]: value } : t))
    );
  };

  const handleMoveUp = (id: number) => {
    const current = sortedTemplates.find((t) => t.id === id);
    if (!current) return;
    const index = sortedTemplates.findIndex((t) => t.id === id);
    if (index === 0) return;
    const above = sortedTemplates[index - 1];
    setTemplates((prev) =>
      prev.map((t) => {
        if (t.id === id) return { ...t, sortOrder: above.sortOrder };
        if (t.id === above.id) return { ...t, sortOrder: current.sortOrder };
        return t;
      })
    );
  };

  const handleMoveDown = (id: number) => {
    const current = sortedTemplates.find((t) => t.id === id);
    if (!current) return;
    const index = sortedTemplates.findIndex((t) => t.id === id);
    if (index === sortedTemplates.length - 1) return;
    const below = sortedTemplates[index + 1];
    setTemplates((prev) =>
      prev.map((t) => {
        if (t.id === id) return { ...t, sortOrder: below.sortOrder };
        if (t.id === below.id) return { ...t, sortOrder: current.sortOrder };
        return t;
      })
    );
  };

  const handleSave = async () => {
    setIsSubmitting(true);
    try {
      const roles = sortedTemplates.map((t) => ({
        office_key: t.officeKey,
        title_override: t.titleOverride || undefined,
        sort_order: t.sortOrder,
      }));
      await onUpdate({ clearance_type: selectedType, roles });
      setShowSaveConfirm(false);
    } catch (error) {
      console.error("Failed to save template:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setTemplates(initialTemplates);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Clearance Type Templates</CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleReset}>
              Reset
            </Button>
            <Button onClick={() => setShowSaveConfirm(true)} disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-6">
          <label className="block text-sm mb-2">Clearance Type</label>
          <Select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value as any)}
            className="w-full md:w-64"
          >
            <option value="internal">Internal</option>
            <option value="graduating">Graduating</option>
            <option value="non_graduating">Non-Graduating</option>
          </Select>
        </div>

        <div className="space-y-3">
          {sortedTemplates.map((template, index) => (
            <div key={template.id} className="flex items-center gap-3 p-3 border rounded-lg">
              <div className="flex flex-col gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleMoveUp(template.id)}
                  disabled={index === 0}
                  className="p-1 h-6"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleMoveDown(template.id)}
                  disabled={index === sortedTemplates.length - 1}
                  className="p-1 h-6"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </Button>
              </div>

              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs mb-1">Office</label>
                  <Select
                    value={template.officeKey}
                    onChange={(e) => handleRoleChange(template.id, "officeKey", e.target.value)}
                    className="w-full"
                  >
                    <option value="">Select office...</option>
                    {offices.map((o) => (
                      <option key={o.officeKey} value={o.officeKey}>
                        {o.title}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-xs mb-1">Title Override (optional)</label>
                  <Input
                    value={template.titleOverride ?? ""}
                    onChange={(e) => handleRoleChange(template.id, "titleOverride", e.target.value)}
                    placeholder="Override display title"
                  />
                </div>
              </div>

              <Button
                size="sm"
                variant="destructive"
                onClick={() => handleRemoveRole(template.id)}
                className="h-10"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          ))}

          <Button onClick={handleAddRole} variant="outline" className="w-full">
            <Plus className="w-4 h-4 mr-2" /> Add Role
          </Button>
        </div>

        {showSaveConfirm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-background rounded-lg p-6 max-w-md w-full mx-4 shadow-lg">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-destructive/10 rounded-full flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6 text-destructive" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">Save Template Changes?</h3>
                  <p className="text-sm text-muted-foreground">This will affect future clearances</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                Are you sure you want to save the {TYPE_LABELS[selectedType]} template? This will
                be used as the default when creating new {TYPE_LABELS[selectedType]} clearances.
              </p>
              <div className="flex gap-3 justify-end">
                <Button variant="outline" onClick={() => setShowSaveConfirm(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={isSubmitting}>
                  {isSubmitting ? "Saving..." : "Save"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
