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
import { CustomSelect } from "@/components/shared/eclearance/CustomSelect";
import { Badge } from "@/components/shared/eclearance/Badge";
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
}

export function CreateClearanceView({
  assignedCampus,
  rosterPeriods,
  officesWithHeads,
  clearanceTypes,
  existingClearance,
  onCreateClearance,
  onUpdateClearance,
  onPreviewRoster,
  onLoadTemplate,
}: CreateClearanceViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const isUpdateMode = existingClearance !== null;

  console.log("CreateClearanceView - isUpdateMode:", isUpdateMode);
  console.log("CreateClearanceView - existingClearance:", existingClearance);

  // Initialize state with existing data if in update mode
  const [clearanceType, setClearanceType] = useState(
    isUpdateMode ? existingClearance?.clearanceType || (clearanceTypes[0]?.type_name || "internal") : (clearanceTypes[0]?.type_name || "internal")
  );
  const [roles, setRoles] = useState<ClearanceRoleLine[]>(
    isUpdateMode && existingClearance?.roles ? existingClearance.roles : []
  );
  const [selectedRosterPeriodId, setSelectedRosterPeriodId] = useState<number | null>(null);
  const [schoolYear, setSchoolYear] = useState(isUpdateMode ? existingClearance?.schoolYear || "" : "");
  const [semester, setSemester] = useState(isUpdateMode ? existingClearance?.semester || "" : "");
  const [preview, setPreview] = useState<{ schoolId: string; name: string; course: string; year: string }[]>([]);
  const [previewPage, setPreviewPage] = useState(1);
  const PREVIEW_PAGE_SIZE = 10;
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formWarning, setFormWarning] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  console.log("CreateClearanceView - initialized roles:", roles);

  const loadTemplate = async (type: string) => {
    try {
      const template = await onLoadTemplate(type);
      setRoles(
        template.map((t: any) => {
          const officeKey = t.officeKey;
          const title = t.title;
          const officeWithHead = officesWithHeads.find((o) => o.officeKey === officeKey);
          return {
            officeKey,
            title,
            headName: officeWithHead?.headName ?? "",
          };
        })
      );
    } catch (error) {
      console.error("Failed to load template:", error);
      setRoles([]);
    }
  };

  const handleTypeChange = (type: string) => {
    setClearanceType(type);
    loadTemplate(type);
  };

  const handleAddRole = () => {
    setRoles((prev) => [
      ...prev,
      { officeKey: "", title: "", headName: "" },
    ]);
  };

  const handleRemoveRole = (index: number) => {
    setRoles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleRoleChange = (index: number, field: keyof ClearanceRoleLine, value: string) => {
    setRoles((prev) =>
      prev.map((r, i) => {
        if (i === index) {
          const updated = { ...r, [field]: value };
          // If office key is changed, auto-populate head name
          if (field === "officeKey") {
            const officeWithHead = officesWithHeads.find((o) => o.officeKey === value);
            if (officeWithHead) {
              updated.headName = officeWithHead.headName;
              updated.title = officeWithHead.title;
            }
          }
          return updated;
        }
        return r;
      })
    );
  };

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    setRoles((prev) => {
      const newRoles = [...prev];
      [newRoles[index - 1], newRoles[index]] = [newRoles[index], newRoles[index - 1]];
      return newRoles;
    });
  };

  const handleMoveDown = (index: number) => {
    if (index === roles.length - 1) return;
    setRoles((prev) => {
      const newRoles = [...prev];
      [newRoles[index], newRoles[index + 1]] = [newRoles[index + 1], newRoles[index]];
      return newRoles;
    });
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
      setPreview([]);
      setPreviewPage(1);
      setPreviewError(null);
    }
  };

  const handleLoadPreview = async () => {
    setPreviewError(null);
    
    // Use selected roster period's values if available, otherwise use manual values
    let previewSchoolYear = schoolYear;
    let previewSemester = semester || "1";
    
    if (selectedRosterPeriodId) {
      const period = rosterPeriods.find((rp) => rp.id === selectedRosterPeriodId);
      if (period) {
        previewSchoolYear = period.schoolYear;
        previewSemester = period.semester;
      }
    }
    
    if (!previewSchoolYear.trim()) {
      setPreviewError("Select a roster period first.");
      return;
    }
    
    startTransition(async () => {
      try {
        const students = await onPreviewRoster(previewSchoolYear, previewSemester, clearanceType || "internal");
        setPreview(students);
      } catch (error) {
        setPreviewError(
          error instanceof Error ? error.message : "Failed to load students."
        );
      }
    });
  };

  const handleCreate = async () => {
    setFormError(null);
    if (!schoolYear.trim()) {
      setFormError("Enter a school year.");
      return;
    }
    if (roles.length === 0) {
      setFormError("Add at least one role.");
      return;
    }
    const hasEmptyRole = roles.some((r) => !r.officeKey.trim() || !r.title.trim());
    if (hasEmptyRole) {
      setFormError("All roles must have an office key and title.");
      return;
    }
    setIsCreating(true);
    setFormWarning(null);
    setFormError(null);
    try {
      if (isUpdateMode && existingClearance) {
        await onUpdateClearance({
          id: existingClearance.id,
          schoolYear,
          semester: semester || "1",
          clearanceType: clearanceType || "internal",
          roles,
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
        
        const result = await onCreateClearance({
          schoolYear,
          semester: semester || "1",
          clearanceType: clearanceType || "internal",
          roles,
          rosterSchoolYear,
          rosterSemester,
        });
        if (result.warning) {
          setFormWarning(result.warning);
        }
      }
      router.push("/registrar/dashboard");
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : `Failed to ${isUpdateMode ? "update" : "create"} clearance.`
      );
    } finally {
      setIsCreating(false);
    }
  };

  // Load initial template on mount (only for create mode)
  useEffect(() => {
    if (!isUpdateMode) {
      loadTemplate(clearanceType || "internal");
    }
  }, []);

  return (
    <div className="p-8">
      <div className="mb-6">
        <Button
          variant="ghost"
          onClick={() => router.back()}
          className="mb-4"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
        <h1 className="font-heading text-2xl font-semibold mb-2">
          {isUpdateMode ? "Update Clearance" : "Create New Clearance"}
        </h1>
        <p className="text-muted-foreground">
          Pick the clearance type, adjust its roles if needed, then enter the period and load the imported roster. The clearance enrolls exactly those students against the roles below. One clearance per type can be active at a time.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Clearance Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <label className="block text-sm mb-2">Clearance Type *</label>
              <Select
                value={clearanceType}
                onChange={(e) => handleTypeChange(e.target.value)}
                className="w-full"
              >
                {clearanceTypes.map((ct) => (
                  <option key={ct.type_id} value={ct.type_name}>
                    {ct.type_name.charAt(0).toUpperCase() + ct.type_name.slice(1)}
                    {ct.description && ` - ${ct.description}`}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="block text-sm mb-2">Roster Period *</label>
              <Select
                value={selectedRosterPeriodId?.toString() ?? ""}
                onChange={(e) => handleRosterPeriodChange(e.target.value)}
                className="w-full"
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
              />
            </div>

            <div>
              <label className="block text-sm mb-2">Semester</label>
              <Select
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full"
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
              <Input value={assignedCampus} disabled />
            </div>

            <div className="flex gap-2">
              <Button
                onClick={handleLoadPreview}
                disabled={isPending}
                className="flex-1"
              >
                {isPending ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : null}
                Load Students
              </Button>
            </div>

            {previewError && (
              <p className="text-sm text-error">{previewError}</p>
            )}

            {preview.length > 0 && (
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm font-semibold mb-2">
                  {preview.length} students will be enrolled:
                </p>
                <div className="max-h-60 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2 px-2 font-medium">Student ID</th>
                        <th className="text-left py-2 px-2 font-medium">Name</th>
                        <th className="text-left py-2 px-2 font-medium">Course</th>
                        <th className="text-left py-2 px-2 font-medium">Year Level</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview
                        .slice((previewPage - 1) * PREVIEW_PAGE_SIZE, previewPage * PREVIEW_PAGE_SIZE)
                        .map((s, i) => (
                          <tr key={`${s.schoolId}-${i}`} className="border-b last:border-0">
                            <td className="py-2 px-2 font-mono text-muted-foreground">{s.schoolId}</td>
                            <td className="py-2 px-2">{s.name}</td>
                            <td className="py-2 px-2">{s.course}</td>
                            <td className="py-2 px-2">{s.year}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
                {preview.length > PREVIEW_PAGE_SIZE && (
                  <div className="flex items-center justify-between mt-3">
                    <p className="text-xs text-muted-foreground">
                      Showing {(previewPage - 1) * PREVIEW_PAGE_SIZE + 1}-{Math.min(previewPage * PREVIEW_PAGE_SIZE, preview.length)} of {preview.length}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setPreviewPage(previewPage - 1)}
                        disabled={previewPage === 1}
                      >
                        Previous
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setPreviewPage(previewPage + 1)}
                        disabled={previewPage * PREVIEW_PAGE_SIZE >= preview.length}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Clearance Roles</CardTitle>
            <p className="text-sm text-muted-foreground">
              Rename, reorder, add or remove roles for this clearance. A role's head signs in to clear students; roles without an account stay pending until one is linked.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {roles.map((role, index) => (
              <div key={index} className="flex items-start gap-3 p-3 border rounded-lg">
                <div className="flex flex-col gap-1 mt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleMoveUp(index)}
                    disabled={index === 0}
                    className="p-1 h-6"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleMoveDown(index)}
                    disabled={index === roles.length - 1}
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
                      onChange={(e) => handleRoleChange(index, "title", e.target.value)}
                      placeholder="e.g. Library"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">Office</label>
                    <CustomSelect
                      value={role.officeKey}
                      onChange={(value) => handleRoleChange(index, "officeKey", value)}
                      options={officesWithHeads.map((o) => ({
                        value: o.officeKey,
                        label: o.title,
                      }))}
                      placeholder="Select office..."
                      maxVisibleOptions={8}
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">Head name (optional)</label>
                    <Input
                      value={role.headName}
                      onChange={(e) => handleRoleChange(index, "headName", e.target.value)}
                      placeholder="e.g. Juan dela Cruz"
                    />
                  </div>
                </div>

                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => handleRemoveRole(index)}
                  className="h-10 mt-6"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}

            <Button onClick={handleAddRole} variant="outline" className="w-full">
              <Plus className="w-4 h-4 mr-2" />
              Add Role
            </Button>
          </CardContent>
        </Card>
      </div>

      {formWarning && (
        <div className="mt-6 p-4 bg-[#F4B942]/10 border border-[#F4B942] rounded-lg">
          <p className="text-sm text-[#271900]">{formWarning}</p>
        </div>
      )}

      {formError && (
        <div className="mt-6 p-4 bg-error/10 border border-error rounded-lg">
          <p className="text-sm text-error">{formError}</p>
        </div>
      )}

      <div className="mt-6 flex gap-3">
        <Button
          onClick={handleCreate}
          disabled={isCreating || isPending}
          className="flex-1"
        >
          {isCreating ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : null}
          {isUpdateMode ? "Update Clearance" : "Create Clearance"}
        </Button>
        <Button
          variant="outline"
          onClick={() => router.back()}
          disabled={isCreating}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
