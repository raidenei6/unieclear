"use client";

import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2, ChevronUp, ChevronDown, Loader2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
import { Select } from "@/components/shared/eclearance/Select";
import { EditableSelect } from "@/components/shared/eclearance/EditableSelect";
import { Badge } from "@/components/shared/eclearance/Badge";
import { BisuLoadingSpinner } from "@/components/shared/eclearance/BisuLoadingSpinner";
import type { ClearanceRoleLine, ClearanceType, RosterPeriod, ClearanceCycle } from "@/types/eclearance";

const SEMESTERS = ["1", "2"];
const TYPE_LABELS: Record<ClearanceType, string> = {
  internal: "Internal",
  graduating: "Graduating",
  non_graduating: "Non-Graduating",
};

interface CreateClearanceViewProps {
  assignedCampus: string;
  rosterPeriods: RosterPeriod[];
  officesWithHeads: { officeKey: string; title: string; headName: string }[];
  clearanceTypes: { type_id: number; type_name: string; description: string | null }[];
  designations: { designation_id: number; designation_key: string; display_name: string; description: string | null; is_active: boolean }[];
  existingClearance: ClearanceCycle | null;
  onCreateClearance: (data: {
    schoolYear: string;
    semester: string;
    clearanceType: string;
    roles: ClearanceRoleLine[];
    rosterSchoolYear?: string;
    rosterSemester?: string;
  }) => Promise<{ clearance: any; warning?: string }>;
  onUpdateClearance: (data: {
    id: number;
    schoolYear: string;
    semester: string;
    clearanceType: string;
    roles: ClearanceRoleLine[];
  }) => Promise<any>;
  onPreviewRoster: (schoolYear: string, semester: string, clearanceType: string) => Promise<{
    schoolId: string;
    name: string;
    course: string;
    year: string;
  }[]>;
  onLoadTemplate: (type: string) => Promise<
    Array<{ officeKey: string; title: string; sortOrder: number } | ClearanceRoleLine>
  >;
  onListSavedTemplates: (clearanceType?: string) => Promise<Array<{ id: number; name: string; clearanceType: string; createdAt: string; updatedAt: string }>>;
  onGetSavedTemplate: (templateId: number) => Promise<{ template: { id: number; name: string; clearanceType: string }; roles: ClearanceRoleLine[] }>;
  onSaveTemplate: (name: string, clearanceType: string, roles: ClearanceRoleLine[]) => Promise<{ templateId: number }>;
  onDeleteTemplate: (templateId: number) => Promise<void>;
  onGetUsersByOfficeAndDesignation: (office: string, designationId: number) => Promise<Array<{ userId: string; firstName: string; lastName: string; email: string }>>;
  collegeDeanAssignments: Array<{
    collegeId: number;
    collegeKey: string;
    collegeTitle: string;
    deanIsmisId: number;
    deanUserId: string;
    deanFirstName: string;
    deanLastName: string;
    deanEmail: string;
  }>;
  mostRecentTemplate: { id: number; name: string; clearanceType: string; createdAt: string; updatedAt: string } | null;
}

export function CreateClearanceView({
  assignedCampus,
  rosterPeriods,
  officesWithHeads,
  clearanceTypes,
  designations,
  existingClearance,
  onCreateClearance,
  onUpdateClearance,
  onPreviewRoster,
  onLoadTemplate,
  onListSavedTemplates,
  onGetSavedTemplate,
  onSaveTemplate,
  onDeleteTemplate,
  onGetUsersByOfficeAndDesignation,
  collegeDeanAssignments,
  mostRecentTemplate,
}: CreateClearanceViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const isUpdateMode = existingClearance !== null;

  console.log("CreateClearanceView - isUpdateMode:", isUpdateMode);
  console.log("CreateClearanceView - existingClearance:", existingClearance);

  // Clearance section structure
  interface ClearanceSection {
    id: string;
    type: string;
    roles: ClearanceRoleLine[];
  }

  // Map colleges to their courses
  const COLLEGE_COURSE_MAPPING: Record<string, string[]> = {
    "CSM": ["BSCS", "BSHM", "BSES"],
    "CTE": ["BSED-MATH", "BEED", "BTLED-HE"],
  };

  // Initialize state with existing data if in update mode
  const [clearanceSections, setClearanceSections] = useState<ClearanceSection[]>(
    isUpdateMode && existingClearance
      ? [{ id: "1", type: existingClearance.clearanceType || "internal", roles: existingClearance.roles || [] }]
      : [{ id: "1", type: clearanceTypes[0]?.type_name || "internal", roles: [] }]
  );
  const [selectedRosterPeriodId, setSelectedRosterPeriodId] = useState<number | null>(null);
  const [schoolYear, setSchoolYear] = useState(isUpdateMode ? existingClearance?.schoolYear || "" : "");
  const [semester, setSemester] = useState(isUpdateMode ? existingClearance?.semester || "" : "");
  const [formError, setFormError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [savedTemplates, setSavedTemplates] = useState<Array<{ id: number; name: string; clearanceType: string }>>([]);
  const [showSaveDialog, setShowSaveDialog] = useState<{ sectionId: string } | null>(null);
  const [templateName, setTemplateName] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<{ type: string | "all"; templateId?: number; templateName?: string; templateCount?: number } | null>(null);
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<Record<string, number>>({});
  const [pendingHeadNameFetch, setPendingHeadNameFetch] = useState<{ sectionId: string; index: number; officeKey: string; designationId: number } | null>(null);
  const [usersByRole, setUsersByRole] = useState<Record<string, Array<{ userId: string; firstName: string; lastName: string; email: string }>>>({});
  const [hasAutoLoadedTemplate, setHasAutoLoadedTemplate] = useState(false);
  const [loadingSectionId, setLoadingSectionId] = useState<string | null>(null);
  const [loadingRoleKey, setLoadingRoleKey] = useState<string | null>(null);
  const [loadingTypeChange, setLoadingTypeChange] = useState<string | null>(null);

  console.log("CreateClearanceView - initialized clearanceSections:", clearanceSections);

  // Auto-load saved templates dropdown on mount
  useEffect(() => {
    const defaultType = clearanceSections[0]?.type || "internal";
    handleLoadSavedTemplates(defaultType);
  }, []);

  // Auto-load default internal template when creating a new clearance
  useEffect(() => {
    if (!isUpdateMode && !hasAutoLoadedTemplate && savedTemplates.length > 0) {
      // Load the first available template (most recent is typically first)
      const firstTemplate = savedTemplates[0];
      if (firstTemplate) {
        handleLoadSavedTemplate("1", firstTemplate.id);
        setHasAutoLoadedTemplate(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isUpdateMode, hasAutoLoadedTemplate, savedTemplates.length]);

  const loadTemplate = async (sectionId: string, type: string) => {
    try {
      const template = await onLoadTemplate(type);
      // If template is empty or doesn't exist, use default offices
      if (!template || template.length === 0) {
        console.log("Template is empty, using default offices");
        setClearanceSections((prev) =>
          prev.map((section) => {
            if (section.id === sectionId) {
              return {
                ...section,
                type,
                roles: officesWithHeads.map((o) => ({
                  officeKey: o.officeKey,
                  title: o.title,
                  headName: o.headName || "",
                  designationId: undefined,
                })),
              };
            }
            return section;
          })
        );
      } else {
        setClearanceSections((prev) =>
          prev.map((section) => {
            if (section.id === sectionId) {
              return {
                ...section,
                type,
                roles: template.map((t: any) => {
                  const officeKey = t.officeKey;
                  const title = t.title;
                  const headName = t.headName || "";
                  const designationId = t.designationId;
                  return {
                    officeKey,
                    title,
                    headName,
                    designationId,
                  };
                }),
              };
            }
            return section;
          })
        );
      }
    } catch (error) {
      console.error("Failed to load template:", error);
      // Fallback: load default offices from officesWithHeads if template fails
      setClearanceSections((prev) =>
        prev.map((section) => {
          if (section.id === sectionId) {
            return {
              ...section,
              type,
              roles: officesWithHeads.map((o) => ({
                officeKey: o.officeKey,
                title: o.title,
                headName: o.headName || "",
                designationId: undefined,
              })),
            };
          }
          return section;
        })
      );
    }
  };

  const handleTypeChange = (sectionId: string, type: string) => {
    loadTemplate(sectionId, type);
  };

  const handleAddRole = (sectionId: string) => {
    setClearanceSections((prev) =>
      prev.map((section) => {
        if (section.id === sectionId) {
          return {
            ...section,
            roles: [...section.roles, { officeKey: "", title: "", headName: "", designationId: undefined }],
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

  const handleRoleChange = (sectionId: string, index: number, field: keyof ClearanceRoleLine, value: string | number[] | number | undefined) => {
    setClearanceSections((prev) =>
      prev.map((section) => {
        if (section.id === sectionId) {
          const updatedRoles = section.roles.map((r, i) => {
            if (i === index) {
              const updated = { ...r, [field]: value };
              // If office key is changed, auto-populate title
              if (field === "officeKey" && typeof value === "string") {
                const officeWithHead = officesWithHeads.find((o) => o.officeKey === value);
                if (officeWithHead) {
                  updated.title = officeWithHead.title;
                }
                // If dean is selected, clear head name and college to allow selection
                if (value === "dean") {
                  updated.headName = "";
                  // We'll add a college field to track which dean
                }
              }
              // If designation or office is changed, trigger head name fetch if both are set
              if ((field === "designationId" || field === "officeKey") && updated.designationId && updated.officeKey && updated.officeKey !== "dean") {
                setLoadingRoleKey(`${sectionId}-${index}`);
                setPendingHeadNameFetch({ sectionId, index, officeKey: updated.officeKey, designationId: updated.designationId });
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
    if (index === 0) return;
    setClearanceSections((prev) =>
      prev.map((section) => {
        if (section.id === sectionId) {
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
        if (section.id === sectionId) {
          if (index === section.roles.length - 1) return section;
          const newRoles = [...section.roles];
          [newRoles[index], newRoles[index + 1]] = [newRoles[index + 1], newRoles[index]];
          return { ...section, roles: newRoles };
        }
        return section;
      })
    );
  };

  const handleAddClearanceSection = () => {
    const usedTypes = clearanceSections.map((s) => s.type);
    const availableType = clearanceTypes.find((ct) => !usedTypes.includes(ct.type_name));
    if (availableType) {
      const newId = Date.now().toString();
      setClearanceSections((prev) => [
        ...prev,
        { id: newId, type: availableType.type_name, roles: [] },
      ]);
      loadTemplate(newId, availableType.type_name);
    }
  };

  const handleRemoveClearanceSection = (sectionId: string) => {
    if (clearanceSections.length === 1) return;
    setClearanceSections((prev) => prev.filter((s) => s.id !== sectionId));
  };

  const handleLoadSavedTemplates = async (clearanceType: string) => {
    try {
      setLoadingTypeChange(clearanceType);
      const templates = await onListSavedTemplates(clearanceType);
      setSavedTemplates(templates);
    } catch (error) {
      console.error("Failed to load saved templates:", error);
    } finally {
      setLoadingTypeChange(null);
    }
  };

  const handleLoadSavedTemplate = async (sectionId: string, templateId: number) => {
    try {
      setLoadingSectionId(sectionId);
      const result = await onGetSavedTemplate(templateId);
      setSelectedTemplateIds((prev) => ({ ...prev, [sectionId]: templateId }));
      
      // Fetch users for all roles with designation and office in parallel
      const userFetchPromises = result.roles.map(async (role, index) => {
        if (role.designationId && role.officeKey && !role.headName) {
          try {
            const users = await onGetUsersByOfficeAndDesignation(role.officeKey, role.designationId);
            const roleKey = `${sectionId}-${index}`;
            return { roleKey, users, index };
          } catch (error) {
            console.error(`Failed to fetch users for ${role.officeKey}:`, error);
            return null;
          }
        }
        return null;
      });

      const userFetchResults = await Promise.all(userFetchPromises);

      // Prepare all updates in a single batch
      const usersByRoleUpdates: Record<string, Array<{ userId: string; firstName: string; lastName: string; email: string }>> = {};
      const updatedRoles = result.roles.map((role, index) => {
        const userResult = userFetchResults.find(r => r?.index === index);
        if (userResult?.users && userResult.users.length === 1) {
          usersByRoleUpdates[userResult.roleKey] = userResult.users;
          return { ...role, headName: `${userResult.users[0].lastName}, ${userResult.users[0].firstName}` };
        } else if (userResult?.users) {
          usersByRoleUpdates[userResult.roleKey] = userResult.users;
        }
        return role;
      });

      // Batch all state updates in a single render
      startTransition(() => {
        setUsersByRole((prev) => ({ ...prev, ...usersByRoleUpdates }));
        setClearanceSections((prev) =>
          prev.map((section) => {
            if (section.id === sectionId) {
              return {
                ...section,
                type: result.template.clearanceType,
                roles: updatedRoles,
              };
            }
            return section;
          })
        );
      });
    } catch (error) {
      console.error("Failed to load saved template:", error);
    } finally {
      setLoadingSectionId(null);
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
      // Reload saved templates for this type
      handleLoadSavedTemplates(section.type);
    } catch (error) {
      console.error("Failed to save template:", error);
      setFormError(error instanceof Error ? error.message : "Failed to save template");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteTemplate = async (sectionId: string) => {
    const selectedTemplateId = selectedTemplateIds[sectionId];
    if (!selectedTemplateId) return;
    
    const template = savedTemplates.find(t => t.id === selectedTemplateId);
    if (!template) return;

    setShowDeleteConfirm({ type: sectionId, templateId: selectedTemplateId, templateName: template.name });
  };

  const handleDeleteAllTemplates = async () => {
    try {
      // Fetch all templates across all types
      const allTemplates = await onListSavedTemplates();
      setShowDeleteConfirm({ type: "all", templateCount: allTemplates.length });
    } catch (error) {
      console.error("Failed to fetch templates:", error);
      setFormError(error instanceof Error ? error.message : "Failed to fetch templates");
    }
  };

  const handleConfirmDelete = async () => {
    if (!showDeleteConfirm) return;

    try {
      if (showDeleteConfirm.type === "all") {
        // Fetch all templates across all types
        const allTemplates = await onListSavedTemplates();
        // Delete all templates
        for (const template of allTemplates) {
          await onDeleteTemplate(template.id);
        }
        // Reload all saved templates for each section
        clearanceSections.forEach((section) => {
          handleLoadSavedTemplates(section.type);
        });
        // Clear selected template IDs
        setSelectedTemplateIds({});
      } else if (showDeleteConfirm.templateId) {
        // Delete single template
        await onDeleteTemplate(showDeleteConfirm.templateId);
        // Clear selected template ID for this section
        setSelectedTemplateIds((prev) => {
          const updated = { ...prev };
          delete updated[showDeleteConfirm.type];
          return updated;
        });
        // Reload saved templates for this section's type
        const section = clearanceSections.find(s => s.id === showDeleteConfirm.type);
        if (section) {
          handleLoadSavedTemplates(section.type);
        }
      }
      setShowDeleteConfirm(null);
    } catch (error) {
      console.error("Failed to delete templates:", error);
      setFormError(error instanceof Error ? error.message : "Failed to delete templates");
    }
  };

  const handleRosterPeriodChange = (periodId: string) => {
    const id = parseInt(periodId);
    setSelectedRosterPeriodId(id);
    const period = rosterPeriods.find((rp) => rp.id === id);
    if (period) {
      // Only auto-fill if fields are empty, allowing manual override
      if (!schoolYear.trim()) {
        setSchoolYear(period.schoolYear);
      }
      if (!semester.trim()) {
        setSemester(period.semester);
      }
    }
  };

  const handleCreate = async () => {
    setFormError(null);
    if (!schoolYear.trim()) {
      setFormError("Enter a school year.");
      return;
    }
    
    // Validate school year format (YYYY-YYYY)
    const schoolYearRegex = /^\d{4}-\d{4}$/;
    if (!schoolYearRegex.test(schoolYear.trim())) {
      setFormError("School year must be in format YYYY-YYYY (e.g., 2024-2025).");
      return;
    }
    
    // Validate school year makes sense (end year should be start year + 1)
    const [startYear, endYear] = schoolYear.split('-').map(Number);
    if (endYear !== startYear + 1) {
      setFormError("Invalid school year. End year must be one year after start year (e.g., 2024-2025).");
      return;
    }
    
    // Validate all clearance sections
    for (const section of clearanceSections) {
      if (section.roles.length === 0) {
        setFormError(`Add at least one role for ${TYPE_LABELS[section.type as ClearanceType] || section.type} clearance.`);
        return;
      }
      const hasEmptyRole = section.roles.some((r) => !r.officeKey.trim() || !r.title.trim());
      if (hasEmptyRole) {
        setFormError(`All roles must have an office key and title for ${TYPE_LABELS[section.type as ClearanceType] || section.type} clearance.`);
        return;
      }
    }
    
    setIsCreating(true);
    setFormError(null);
    
    try {
      if (isUpdateMode && existingClearance) {
        const section = clearanceSections[0];
        await onUpdateClearance({
          id: existingClearance.id,
          schoolYear,
          semester: semester || "1",
          clearanceType: section.type,
          roles: section.roles,
        });
      } else {
        // Get roster school year/semester from selected period if available
        let rosterSchoolYear: string | undefined;
        let rosterSemester: string | undefined;
        
        if (selectedRosterPeriodId) {
          const period = rosterPeriods.find((rp) => rp.id === selectedRosterPeriodId);
          if (period) {
            rosterSchoolYear = period.schoolYear;
            rosterSemester = period.semester;
          }
        }
        
        // Create all clearances
        for (const section of clearanceSections) {
          await onCreateClearance({
            schoolYear,
            semester: semester || "1",
            clearanceType: section.type,
            roles: section.roles,
            rosterSchoolYear,
            rosterSemester,
          });
        }
      }
      router.push("/registrar/clearances");
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : `Failed to ${isUpdateMode ? "update" : "create"} clearance.`
      );
    } finally {
      setIsCreating(false);
    }
  };

  // Load initial templates on mount (only for create mode)
  useEffect(() => {
    if (!isUpdateMode) {
      clearanceSections.forEach((section) => {
        loadTemplate(section.id, section.type);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-populate head name when designation changes
  useEffect(() => {
    if (pendingHeadNameFetch) {
      const { sectionId, index, officeKey, designationId } = pendingHeadNameFetch;
      const roleKey = `${sectionId}-${index}`;
      setLoadingRoleKey(roleKey);
      
      onGetUsersByOfficeAndDesignation(officeKey, designationId).then((users) => {
        setUsersByRole((prev) => ({
          ...prev,
          [roleKey]: users,
        }));

        // If only one user is found, automatically select them
        if (users.length === 1) {
          setClearanceSections((prev) =>
            prev.map((s) => {
              if (s.id === sectionId) {
                return {
                  ...s,
                  roles: s.roles.map((r, i) => {
                    if (i === index) {
                      return { ...r, headName: `${users[0].lastName}, ${users[0].firstName}` };
                    }
                    return r;
                  }),
                };
              }
              return s;
            })
          );
        } else if (users.length === 0) {
          // Clear head name if no users found
          setClearanceSections((prev) =>
            prev.map((s) => {
              if (s.id === sectionId) {
                return {
                  ...s,
                  roles: s.roles.map((r, i) => {
                    if (i === index) {
                      return { ...r, headName: "" };
                    }
                    return r;
                  }),
                };
              }
              return s;
            })
          );
        }
        setPendingHeadNameFetch(null);
        setLoadingRoleKey(null);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingHeadNameFetch]);

  return (
    <div className="p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-heading text-2xl font-semibold mb-2">
          {isUpdateMode ? "Update Clearance" : "Create New Clearance"}
        </h1>
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => router.push("/registrar/clearances")}
            disabled={isCreating}
          >
            Cancel
          </Button>
          <Button
            onClick={handleCreate}
            disabled={isCreating || isPending}
          >
            {isCreating ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : null}
            {isUpdateMode ? "Update Clearance" : "Create Clearance"}
          </Button>
        </div>
      </div>


      <div className="grid grid-cols-1 gap-6">
        <Card>
          <CardContent>
            <div className="flex flex-wrap gap-4 items-end justify-end">
              <div>
                <label className="block text-sm mb-2">Roster Period *</label>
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
                <label className="block text-sm mb-2">School Year</label>
                <Input 
                  value={schoolYear} 
                  onChange={(e) => setSchoolYear(e.target.value)}
                  placeholder="e.g., 2026-2027"
                  className="w-48"
                />
              </div>

              <div>
                <label className="block text-sm mb-2">Semester</label>
                <Select
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="w-48"
                >
                  <option value="">Select semester...</option>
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
                <h3 className="text-lg font-semibold">Clearance Sections</h3>
                {!isUpdateMode && (
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => handleDeleteAllTemplates()}
                      variant="destructive"
                      size="sm"
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete All Templates
                    </Button>
                    <Button
                      onClick={() => handleAddClearanceSection()}
                      disabled={clearanceSections.length >= clearanceTypes.length}
                      variant="outline"
                      size="sm"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Clearance Type
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {clearanceSections.map((section, sectionIndex) => (
              <div key={section.id} className="border-t pt-6 mt-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-4">
                    <h3 className="text-lg font-semibold">
                      {TYPE_LABELS[section.type as ClearanceType] || section.type} Clearance
                    </h3>
                    {!isUpdateMode && clearanceSections.length > 1 && (
                      <Button
                        onClick={() => handleRemoveClearanceSection(section.id)}
                        variant="destructive"
                        size="sm"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                  {!isUpdateMode && (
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
                      <div className="relative">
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
                        {loadingTypeChange === section.type && (
                          <div className="absolute right-8 top-1/2 -translate-y-1/2">
                            <div className="w-4 h-4 border-2 border-[#4b1d8f] rounded-full animate-spin"></div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm text-muted-foreground">
                    Roles for {TYPE_LABELS[section.type as ClearanceType] || section.type} clearance
                  </p>
                  {!isUpdateMode && savedTemplates.length > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">Load saved template:</span>
                      <div className="relative">
                        <Select
                          value={selectedTemplateIds[section.id]?.toString() || ""}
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
                        {loadingSectionId === section.id && (
                          <div className="absolute right-8 top-1/2 -translate-y-1/2">
                            <div className="w-4 h-4 border-2 border-[#4b1d8f] rounded-full animate-spin"></div>
                          </div>
                        )}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteTemplate(section.id)}
                        title="Delete selected template"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  )}
                </div>

                <div className="relative">
                  {loadingSectionId === section.id && (
                    <div className="absolute inset-0 bg-white/90 flex items-center justify-center z-10 min-h-[400px]">
                      <BisuLoadingSpinner text="Loading template..." />
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {section.roles.map((role, index) => (
                    <div key={index} className="relative flex items-start gap-3 p-3 border rounded-lg">
                      {loadingRoleKey === `${section.id}-${index}` && (
                        <div className="absolute inset-0 bg-white/90 flex items-center justify-center z-10 rounded-lg">
                          <div className="w-8 h-8 border-2 border-[#4b1d8f] rounded-full animate-spin"></div>
                        </div>
                      )}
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
                          <label className="block text-xs mb-1">Unit</label>
                          <Input
                            value={role.title}
                            onChange={(e) => handleRoleChange(section.id, index, "title", e.target.value)}
                            placeholder="e.g. Library"
                            className="max-w-md"
                          />
                        </div>
                        <div>
                          <label className="block text-xs mb-1">Designation</label>
                          <Select
                            value={role.designationId?.toString() ?? ""}
                            onChange={(e) => handleRoleChange(section.id, index, "designationId", e.target.value ? parseInt(e.target.value) : undefined)}
                            className="max-w-md"
                          >
                            <option value="">Select designation...</option>
                            {designations.map((d) => (
                              <option key={d.designation_id} value={d.designation_id.toString()}>
                                {d.display_name}
                              </option>
                            ))}
                          </Select>
                        </div>
                        <div>
                          <label className="block text-xs mb-1">Office</label>
                          <EditableSelect
                            value={role.officeKey}
                            onChange={(value) => handleRoleChange(section.id, index, "officeKey", value)}
                            options={officesWithHeads.map((o) => ({
                              value: o.officeKey,
                              label: o.title,
                            }))}
                            placeholder="Select or type office..."
                            maxVisibleOptions={8}
                            className="max-w-md"
                          />
                        </div>
                        <div>
                          <label className="block text-xs mb-1">Head name (optional)</label>
                          {role.officeKey === "dean" ? (
                            // For dean roles, show that all deans will be automatically assigned
                            <div className="space-y-2">
                              <p className="text-sm text-muted-foreground">
                                All college deans will be automatically assigned. Students will be matched to their college's dean based on their course.
                              </p>
                              {collegeDeanAssignments.length > 0 && (
                                <div className="text-xs text-muted-foreground">
                                  {collegeDeanAssignments.map((assignment) => (
                                    <div key={`${assignment.collegeId}-${assignment.deanIsmisId}`}>
                                      {assignment.collegeTitle}: {assignment.deanLastName}, {assignment.deanFirstName}
                                    </div>
                                  ))}
                                </div>
                              )}
                              {collegeDeanAssignments.length === 0 && (
                                <p className="text-xs text-error">No college deans found. Contact admin to assign deans to colleges.</p>
                              )}
                            </div>
                          ) : role.designationId && role.officeKey && usersByRole[`${section.id}-${index}`] !== undefined ? (
                            usersByRole[`${section.id}-${index}`].length > 0 ? (
                              <Select
                                value={role.headName ?? ""}
                                onChange={(e) => handleRoleChange(section.id, index, "headName", e.target.value)}
                                className="max-w-md"
                              >
                                <option value="">Select user...</option>
                                {usersByRole[`${section.id}-${index}`].map((user) => (
                                  <option key={user.userId} value={`${user.lastName}, ${user.firstName}`}>
                                    {user.lastName}, {user.firstName}
                                  </option>
                                ))}
                              </Select>
                            ) : (
                              <div>
                                <Input
                                  value={role.headName}
                                  onChange={(e) => handleRoleChange(section.id, index, "headName", e.target.value)}
                                  placeholder="No users found with this office and designation. Enter name manually..."
                                  className="max-w-md"
                                />
                                <p className="text-xs text-muted-foreground mt-1">No users found matching the selected office and designation</p>
                              </div>
                            )
                          ) : (
                            <Input
                              value={role.headName}
                              onChange={(e) => handleRoleChange(section.id, index, "headName", e.target.value)}
                              placeholder="e.g. Juan dela Cruz"
                              className="max-w-md"
                            />
                          )}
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

      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">
              {showDeleteConfirm.type === "all" ? "Delete All Templates" : "Delete Template"}
            </h3>
            <p className="text-sm text-muted-foreground mb-6">
              {showDeleteConfirm.type === "all"
                ? `Delete ALL saved templates (${showDeleteConfirm.templateCount || 0} templates)? This action cannot be undone.`
                : `Delete template "${showDeleteConfirm.templateName}"? This action cannot be undone.`
              }
            </p>
            <div className="flex gap-3 justify-end">
              <Button
                variant="outline"
                onClick={() => setShowDeleteConfirm(null)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleConfirmDelete}
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
