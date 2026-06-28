"use client";

import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Plus, Trash2, ChevronUp, ChevronDown, Loader2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
import { Select } from "@/components/shared/eclearance/Select";
import { Badge } from "@/components/shared/eclearance/Badge";
import type { ClearanceRoleLine, ClearanceType, RosterPeriod, ClearanceCycle } from "@/types/eclearance";
import { CustomSelect } from "@/components/shared/eclearance/CustomSelect";

const SEMESTERS = ["1", "2"];
const TYPE_LABELS: Record<ClearanceType, string> = {
  internal: "Internal",
  graduating: "Graduating",
  non_graduating: "Non-Graduating",
};

interface ClearanceSection {
  id: string;
  type: string;
  roles: ClearanceRoleLine[];
}

interface UpdateClearanceViewProps {
  assignedCampus: string;
  rosterPeriods: RosterPeriod[];
  officesWithHeads: { officeKey: string; title: string; headName: string }[];
  clearanceTypes: { type_id: number; type_name: string; description: string | null }[];
  existingClearance: ClearanceCycle;
  availableStaff?: Array<{
    ismisId: number | string;
    name: string;
    office: string | null;
    officeTitle?: string | null;
    role: string;
  }>;
  onUpdateClearance: (data: {
    id: number;
    schoolYear: string;
    semester: string;
    clearanceType: string;
    roles: ClearanceRoleLine[];
  }) => Promise<any>;
  onLoadTemplate: (type: string) => Promise<
    Array<{ officeKey: string; title: string; sortOrder: number } | ClearanceRoleLine>
  >;
  onListSavedTemplates: (clearanceType?: string) => Promise<Array<{ id: number; name: string; clearanceType: string; createdAt: string; updatedAt: string }>>;
  onGetSavedTemplate: (templateId: number) => Promise<{ template: { id: number; name: string; clearanceType: string }; roles: ClearanceRoleLine[] }>;
  onSaveTemplate: (name: string, clearanceType: string, roles: ClearanceRoleLine[]) => Promise<{ templateId: number }>;
  onDeleteTemplate: (templateId: number) => Promise<void>;
}

export function UpdateClearanceView({
  assignedCampus,
  rosterPeriods,
  officesWithHeads,
  clearanceTypes,
  existingClearance,
  availableStaff = [],
  onUpdateClearance,
  onLoadTemplate,
  onListSavedTemplates,
  onGetSavedTemplate,
  onSaveTemplate,
  onDeleteTemplate,
}: UpdateClearanceViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [searchQueries, setSearchQueries] = useState<Record<string, string>>({});

  // Initialize state with existing data using clearance sections structure
  const [clearanceSections, setClearanceSections] = useState<ClearanceSection[]>(
    [{ id: "1", type: existingClearance.clearanceType || "internal", roles: existingClearance.roles || [] }]
  );
  const [selectedRosterPeriodId, setSelectedRosterPeriodId] = useState<number | null>(null);
  const [schoolYear, setSchoolYear] = useState(existingClearance.schoolYear);
  const [semester, setSemester] = useState(existingClearance.semester);
  const [formError, setFormError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [savedTemplates, setSavedTemplates] = useState<Array<{ id: number; name: string; clearanceType: string }>>([]);
  const [showSaveDialog, setShowSaveDialog] = useState<{ sectionId: string } | null>(null);
  const [templateName, setTemplateName] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Auto-select matching roster period when rosterPeriods load
  useEffect(() => {
    if (rosterPeriods.length > 0) {
      const matchingPeriod = rosterPeriods.find(
        (rp) => rp.schoolYear.trim() === existingClearance.schoolYear.trim() && 
                rp.semester.trim() === existingClearance.semester.trim()
      );
      if (matchingPeriod) {
        setSelectedRosterPeriodId(matchingPeriod.id);
      }
    }
  }, [rosterPeriods, existingClearance.schoolYear, existingClearance.semester]);

  const loadTemplate = async (sectionId: string, type: string) => {
    try {
      const template = await onLoadTemplate(type);
      setClearanceSections((prev) =>
        prev.map((section) => {
          if (section.id === sectionId) {
            return {
              ...section,
              type,
              roles: template.map((t: any) => ({
                officeKey: t.officeKey,
                title: t.title,
                headName: t.headName || "",
              })),
            };
          }
          return section;
        })
      );
    } catch (error) {
      console.error("Failed to load template:", error);
    }
  };

  const handleTypeChange = (sectionId: string, newType: string) => {
    setClearanceSections((prev) =>
      prev.map((section) => {
        if (section.id === sectionId) {
          return { ...section, type: newType, roles: [] };
        }
        return section;
      })
    );
    loadTemplate(sectionId, newType);
  };

  const handleAddRole = (sectionId: string) => {
    setClearanceSections((prev) =>
      prev.map((section) => {
        if (section.id === sectionId) {
          return {
            ...section,
            roles: [...section.roles, { officeKey: "", title: "", headName: "" }],
          };
        }
        return section;
      })
    );
  };

  const handleRemoveRole = (sectionId: string, index: number) => {
    setClearanceSections((prev) =>
      prev.map((section) => {
        if (section.id === sectionId) {
          return {
            ...section,
            roles: section.roles.filter((_, i) => i !== index),
          };
        }
        return section;
      })
    );
  };

  const handleRoleChange = (sectionId: string, index: number, field: keyof ClearanceRoleLine, value: string | number[]) => {
    setClearanceSections((prev) =>
      prev.map((section) => {
        if (section.id === sectionId) {
          const updatedRoles = section.roles.map((r, i) => {
            if (i === index) {
              const updated = { ...r, [field]: value };
              if (field === "officeKey" && typeof value === "string") {
                const officeWithHead = officesWithHeads.find((o) => o.officeKey === value);
                if (officeWithHead) {
                  updated.headName = officeWithHead.headName;
                  updated.title = officeWithHead.title;
                }
              }
              return updated;
            }
            return r;
          });
          return { ...section, roles: updatedRoles };
        }
        return section;
      })
    );
  };

  const handleMoveUp = (sectionId: string, index: number) => {
    setClearanceSections((prev) =>
      prev.map((section) => {
        if (section.id === sectionId && index > 0) {
          const newRoles = [...section.roles];
          [newRoles[index - 1], newRoles[index]] = [newRoles[index], newRoles[index - 1]];
          return { ...section, roles: newRoles };
        }
        return section;
      })
    );
  };

  const handleMoveDown = (sectionId: string, index: number) => {
    setClearanceSections((prev) =>
      prev.map((section) => {
        if (section.id === sectionId && index < section.roles.length - 1) {
          const newRoles = [...section.roles];
          [newRoles[index], newRoles[index + 1]] = [newRoles[index + 1], newRoles[index]];
          return { ...section, roles: newRoles };
        }
        return section;
      })
    );
  };

  const handleLoadSavedTemplates = async (clearanceType: string) => {
    try {
      const templates = await onListSavedTemplates(clearanceType);
      setSavedTemplates(templates);
    } catch (error) {
      console.error("Failed to load saved templates:", error);
    }
  };

  const handleLoadSavedTemplate = async (sectionId: string, templateId: number) => {
    try {
      const result = await onGetSavedTemplate(templateId);
      setClearanceSections((prev) =>
        prev.map((section) => {
          if (section.id === sectionId) {
            return {
              ...section,
              type: result.template.clearanceType,
              roles: result.roles,
            };
          }
          return section;
        })
      );
    } catch (error) {
      console.error("Failed to load saved template:", error);
    }
  };

  const handleSaveTemplate = async () => {
    if (!showSaveDialog || !templateName.trim()) return;
    
    const section = clearanceSections.find((s) => s.id === showSaveDialog.sectionId);
    if (!section) return;

    setIsSaving(true);
    try {
      await onSaveTemplate(templateName.trim(), section.type, section.roles);
      setShowSaveDialog(null);
      setTemplateName("");
      handleLoadSavedTemplates(section.type);
    } catch (error) {
      console.error("Failed to save template:", error);
      setFormError(error instanceof Error ? error.message : "Failed to save template");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteTemplate = async (templateId: number) => {
    try {
      await onDeleteTemplate(templateId);
      setSavedTemplates((prev) => prev.filter((t) => t.id !== templateId));
    } catch (error) {
      console.error("Failed to delete template:", error);
    }
  };

  const handleRosterPeriodChange = (periodId: string) => {
    const id = parseInt(periodId);
    setSelectedRosterPeriodId(id);
    const period = rosterPeriods.find((rp) => rp.id === id);
    if (period) {
      setSchoolYear(period.schoolYear);
      setSemester(period.semester);
    }
  };

  const handleUpdate = async () => {
    setFormError(null);
    if (!schoolYear.trim()) {
      setFormError("Enter a school year.");
      return;
    }
    
    const schoolYearRegex = /^\d{4}-\d{4}$/;
    if (!schoolYearRegex.test(schoolYear.trim())) {
      setFormError("School year must be in format YYYY-YYYY (e.g., 2024-2025).");
      return;
    }
    
    const [startYear, endYear] = schoolYear.split('-').map(Number);
    if (endYear !== startYear + 1) {
      setFormError("Invalid school year. End year must be one year after start year (e.g., 2024-2025).");
      return;
    }
    
    const section = clearanceSections[0];
    if (section.roles.length === 0) {
      setFormError("Add at least one role.");
      return;
    }
    const hasEmptyRole = section.roles.some((r) => !r.officeKey.trim() || !r.title.trim());
    if (hasEmptyRole) {
      setFormError("All roles must have an office key and title.");
      return;
    }
    setIsUpdating(true);
    try {
      await onUpdateClearance({
        id: existingClearance.id,
        schoolYear,
        semester: semester || "1",
        clearanceType: section.type,
        roles: section.roles,
      });
      router.push("/registrar/dashboard");
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Failed to update clearance."
      );
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="p-8">
      {/* Breadcrumb Navigation */}
      <nav className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
        <button
          onClick={() => router.push("/registrar/dashboard")}
          className="hover:text-foreground transition-colors"
        >
          Dashboard
        </button>
        <ChevronRight className="w-4 h-4" />
        <button
          onClick={() => router.push("/registrar/clearances")}
          className="hover:text-foreground transition-colors"
        >
          Clearance Management
        </button>
        <ChevronRight className="w-4 h-4" />
        <span className="text-foreground font-medium">Update Clearance</span>
      </nav>

      <div className="mb-6">
        <h1 className="font-heading text-2xl font-semibold mb-2">
          Update Clearance
        </h1>
        <p className="text-muted-foreground">
          Modify the clearance configuration, roles, and office assignments. Changes will update the existing clearance and reassign office heads accordingly.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Clearance Configuration</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4 items-end justify-end">
              <div>
                <label className="block text-sm mb-2">Roster Period</label>
                <Select
                  value={selectedRosterPeriodId?.toString() ?? ""}
                  onChange={(e) => handleRosterPeriodChange(e.target.value)}
                  className="w-48"
                >
                  <option value="">Select roster period...</option>
                  {rosterPeriods.map((rp) => (
                    <option key={rp.id} value={rp.id.toString()}>
                      {rp.schoolYear} — Semester {rp.semester} ({rp.students} students)
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="block text-sm mb-2">School Year *</label>
                <Input 
                  value={schoolYear} 
                  onChange={(e) => setSchoolYear(e.target.value)}
                  placeholder="e.g., 2026-2027"
                  className="w-48"
                />
              </div>

              <div>
                <label className="block text-sm mb-2">Semester *</label>
                <Select
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="w-48"
                >
                  {SEMESTERS.map((sem) => (
                    <option key={sem} value={sem}>
                      Semester {sem}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="block text-sm mb-2">Campus</label>
                <Input value={assignedCampus} disabled className="w-48" />
              </div>
            </div>

            <div className="border-t pt-6 mt-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">Clearance Configuration</h3>
              </div>
            </div>

            {clearanceSections.map((section) => (
              <div key={section.id} className="border-t pt-6 mt-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-4">
                    <h3 className="text-lg font-semibold">
                      {TYPE_LABELS[section.type as ClearanceType] || section.type} Clearance
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => {
                        setShowSaveDialog({ sectionId: section.id });
                        handleLoadSavedTemplates(section.type);
                      }}
                      variant="outline"
                      size="sm"
                    >
                      Save as Template
                    </Button>
                    <Select
                      value={section.type}
                      onChange={(e) => {
                        handleTypeChange(section.id, e.target.value);
                        handleLoadSavedTemplates(e.target.value);
                      }}
                      className="w-48"
                    >
                      {clearanceTypes.map((ct) => (
                        <option key={ct.type_id} value={ct.type_name}>
                          {TYPE_LABELS[ct.type_name as ClearanceType] || ct.type_name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm text-muted-foreground">
                    Roles for {TYPE_LABELS[section.type as ClearanceType] || section.type} clearance
                  </p>
                  {savedTemplates.length > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">Load saved template:</span>
                      <Select
                        value=""
                        onChange={(e) => {
                          if (e.target.value) {
                            handleLoadSavedTemplate(section.id, parseInt(e.target.value));
                          }
                        }}
                        className="w-48"
                      >
                        <option value="">Select template...</option>
                        {savedTemplates.map((t) => (
                          <option key={t.id} value={t.id.toString()}>
                            {t.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {section.roles.map((role, index) => (
                    <div key={index} className="flex items-start gap-3 p-3 border rounded-lg">
                      <div className="flex flex-col gap-1 mt-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleMoveUp(section.id, index)}
                          disabled={index === 0}
                          className="p-1 h-6"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleMoveDown(section.id, index)}
                          disabled={index === section.roles.length - 1}
                          className="p-1 h-6"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </Button>
                      </div>

                      <div className="flex-1 space-y-2">
                        <div>
                          <label className="block text-xs mb-1">Role / office title</label>
                          <Input
                            value={role.title}
                            onChange={(e) => handleRoleChange(section.id, index, "title", e.target.value)}
                            placeholder="e.g. Library"
                            className="max-w-md"
                          />
                        </div>
                        <div>
                          <label className="block text-xs mb-1">Office</label>
                          <CustomSelect
                            value={role.officeKey}
                            onChange={(value) => handleRoleChange(section.id, index, "officeKey", value)}
                            options={officesWithHeads.map((o) => ({
                              value: o.officeKey,
                              label: o.title,
                            }))}
                            placeholder="Select office..."
                            maxVisibleOptions={8}
                            className="max-w-md"
                          />
                        </div>
                        <div>
                          <label className="block text-xs mb-1">Head name (optional)</label>
                          <Input
                            value={role.headName}
                            onChange={(e) => handleRoleChange(section.id, index, "headName", e.target.value)}
                            placeholder="e.g. Juan dela Cruz"
                            className="max-w-md"
                          />
                        </div>
                        <div>
                          <label className="block text-xs mb-1">Countersigners (optional)</label>
                          <Input
                            placeholder="Search countersigners..."
                            className="max-w-md mb-2"
                            value={searchQueries[`${section.id}-${index}`] || ''}
                            onChange={(e) => {
                              setSearchQueries(prev => ({
                                ...prev,
                                [`${section.id}-${index}`]: e.target.value
                              }));
                            }}
                          />
                          <div className="border rounded p-3 max-w-md max-h-[200px] overflow-y-auto">
                            <div className="space-y-2">
                              {availableStaff
                                .filter(staff => {
                                  const search = searchQueries[`${section.id}-${index}`]?.toLowerCase() || '';
                                  const name = staff.name.toLowerCase();
                                  const office = (staff.officeTitle || staff.office || '').toLowerCase();
                                  const role = staff.role.toLowerCase();
                                  return name.includes(search) || office.includes(search) || role.includes(search);
                                })
                                .map((staff) => (
                                <label key={staff.ismisId} className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 p-2 rounded">
                                  <input
                                    type="checkbox"
                                    checked={role.countersignerIsmisIds?.includes(Number(staff.ismisId)) || false}
                                    onChange={(e) => {
                                      const currentIds = role.countersignerIsmisIds || [];
                                      const staffId = Number(staff.ismisId);
                                      if (e.target.checked) {
                                        handleRoleChange(section.id, index, "countersignerIsmisIds", [...currentIds, staffId]);
                                      } else {
                                        handleRoleChange(section.id, index, "countersignerIsmisIds", currentIds.filter(id => id !== staffId));
                                      }
                                    }}
                                    className="rounded border-gray-300"
                                  />
                                  <div className="flex-1">
                                    <div className="text-sm font-medium">{staff.name}</div>
                                    <div className="text-xs text-muted-foreground">
                                      {staff.officeTitle || staff.office || 'No office'} • {staff.role}
                                    </div>
                                  </div>
                                </label>
                              ))}
                            </div>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">
                            {role.countersignerIsmisIds?.length || 0} countersigner(s) selected
                          </p>
                        </div>
                      </div>

                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleRemoveRole(section.id, index)}
                        className="h-10 mt-6"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))}

                  <Button onClick={() => handleAddRole(section.id)} variant="outline" className="w-full">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Role
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {formError && (
        <div className="mt-6 p-4 bg-error/10 border border-error rounded-lg">
          <p className="text-sm text-error">{formError}</p>
        </div>
      )}

      {showSaveDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">Save Template</h3>
            <div className="mb-4">
              <label className="block text-sm mb-2">Template Name</label>
              <Input
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="e.g., Internal Clearance - AY 2024-2025"
                autoFocus
              />
            </div>
            <div className="flex gap-3 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setShowSaveDialog(null);
                  setTemplateName("");
                }}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSaveTemplate}
                disabled={!templateName.trim() || isSaving}
              >
                {isSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                Save
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 flex gap-3 justify-end">
        <Button
          variant="outline"
          onClick={() => router.push("/registrar/dashboard")}
        >
          Cancel
        </Button>
        <Button
          onClick={handleUpdate}
          disabled={isUpdating}
        >
          {isUpdating ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Updating...
            </>
          ) : (
            "Update Clearance"
          )}
        </Button>
      </div>
    </div>
  );
}
