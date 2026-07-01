"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, Eye, EyeOff } from "lucide-react";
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
import {
  CAMPUSES,
  OFFICE_DEPARTMENTS,
  REI_SUB_DEPARTMENTS,
} from "@/lib/constants";
import type { CreateUserInput, CreateUserResult } from "@/types/eclearance";

interface CreateUserPageViewProps {
  assignedCampus: string;
  officeOptions: { value: string; label: string }[];
  systemOptions: { value: string; label: string }[];
  roleOptions: { value: string; label: string }[];
  postgraduateEducationOptions: { value: string; label: string }[];
  departmentOptions: { value: number; label: string }[];
  rankOptions: { value: string; label: string }[];
  designationOptions: { value: string; label: string; key: string }[];
  collegeOptions: { value: string; label: string }[];
}

export function CreateUserPageView({
  assignedCampus,
  officeOptions,
  systemOptions,
  roleOptions,
  postgraduateEducationOptions,
  departmentOptions,
  rankOptions,
  designationOptions,
  collegeOptions,
}: CreateUserPageViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [formData, setFormData] = useState<{
    firstName: string;
    middleName: string;
    lastName: string;
    ismisId: string;
    password: string;
    email: string;
    role: string;
    roles: string[];
    campus: string;
    office: string;
    reiSubDepartment: string;
    systems: string[];
    postgraduateEducationId: string;
    departmentId: string;
    designationId: string;
    collegeId: string;
  }>({
    firstName: "",
    middleName: "",
    lastName: "",
    ismisId: "",
    password: "",
    email: "",
    role: "office",
    roles: ["office"],
    campus: assignedCampus,
    office: "",
    reiSubDepartment: "",
    systems: ["uecs"], // Default to UECS
    postgraduateEducationId: "",
    departmentId: "",
    designationId: "",
    collegeId: "",
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Auto-set role when designation changes - use designation_key as role
  const handleDesignationChange = (designationId: string) => {
    const designation = designationOptions.find(d => d.value === designationId);
    const newRole = designation?.key || "office";
    setFormData((prev) => ({
      ...prev,
      designationId,
      role: newRole,
      roles: [newRole],
    }));
  };

  const capitalizeFirstLetter = (str: string) => {
    return str
      .toLowerCase()
      .split(' ')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.firstName.trim()) {
      setFormError("First name is required.");
      return;
    }
    if (!formData.lastName.trim()) {
      setFormError("Last name is required.");
      return;
    }
    if (!formData.ismisId.trim()) {
      setFormError("ISMIS ID is required.");
      return;
    }
    if (!formData.password || formData.password.length < 8) {
      setFormError("Password must be at least 8 characters.");
      return;
    }
    if (!formData.email || !formData.email.trim()) {
      setFormError("Email is required.");
      return;
    }
    if (formData.roles.length === 0) {
      setFormError("Select at least one role.");
      return;
    }
    if (!formData.designationId) {
      setFormError("Select a designation.");
      return;
    }
    if (!formData.office) {
      setFormError("Office is required.");
      return;
    }
    if (formData.systems.length === 0) {
      setFormError("Select at least one system.");
      return;
    }

    setIsCreating(true);
    startTransition(async () => {
      try {
        const response = await fetch("/api/admin/users/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            firstName: formData.firstName,
            middleName: formData.middleName,
            lastName: formData.lastName,
            ismisId: formData.ismisId,
            password: formData.password,
            email: formData.email,
            role: formData.role,
            roles: formData.roles,
            campus: formData.campus,
            office: formData.office,
            reiSubDepartment: formData.reiSubDepartment || undefined,
            systems: formData.systems,
            postgraduateEducationId: formData.postgraduateEducationId ? parseInt(formData.postgraduateEducationId) : undefined,
            departmentId: formData.departmentId ? parseInt(formData.departmentId) : undefined,
            designationId: formData.designationId ? parseInt(formData.designationId) : undefined,
            collegeId: formData.collegeId ? parseInt(formData.collegeId) : undefined,
          }),
        });

        const result: CreateUserResult = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Failed to create user");
        }

        router.push("/admin/users");
      } catch (err) {
        setFormError(err instanceof Error ? err.message : "Failed to create user.");
      } finally {
        setIsCreating(false);
      }
    });
  };

  const handleSystemToggle = (systemId: string) => {
    setFormData((prev) => ({
      ...prev,
      systems: prev.systems.includes(systemId)
        ? prev.systems.filter((s) => s !== systemId)
        : [...prev.systems, systemId],
    }));
  };

  return (
    <div className="p-3 sm:p-4 md:p-6 lg:p-8">
      <Card>
        <CardHeader className="pb-3 sm:pb-4">
          <CardTitle className="text-base sm:text-lg md:text-xl lg:text-2xl">User Information</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 sm:p-4">
                <p className="text-sm text-red-800 font-medium">{formError}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
              <div>
                <label className="block text-xs sm:text-sm mb-1 sm:mb-2">Designation *</label>
                <Select
                  value={formData.designationId}
                  onChange={(e) => handleDesignationChange(e.target.value)}
                  required
                  disabled={isCreating}
                >
                  <option value="">Select Designation</option>
                  {designationOptions.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="block text-xs sm:text-sm mb-1 sm:mb-2">Office *</label>
                <CustomSelect
                  value={formData.office}
                  onChange={(value) =>
                    setFormData({ ...formData, office: value })
                  }
                  options={officeOptions}
                  placeholder="Select Office"
                  required
                  maxVisibleOptions={8}
                />
              </div>

              {formData.office?.toLowerCase() === "rei" && (
                <div>
                  <label className="block text-xs sm:text-sm mb-1 sm:mb-2">REI Sub-Department</label>
                  <Select
                    value={formData.reiSubDepartment}
                    onChange={(e) =>
                      setFormData({ ...formData, reiSubDepartment: e.target.value })
                    }
                  >
                    <option value="">Select Sub-Department</option>
                    {REI_SUB_DEPARTMENTS.map((sub) => (
                      <option key={sub.value} value={sub.value}>
                        {sub.label}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              {formData.office?.toLowerCase() === "dean" && (
                <div>
                  <label className="block text-xs sm:text-sm mb-1 sm:mb-2">College</label>
                  <Select
                    value={formData.collegeId}
                    onChange={(e) =>
                      setFormData({ ...formData, collegeId: e.target.value })
                    }
                  >
                    <option value="">Select College</option>
                    {collegeOptions.length > 0 ? (
                      collegeOptions.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))
                    ) : (
                      <option value="" disabled>No colleges available</option>
                    )}
                  </Select>
                </div>
              )}

              <div>
                <label className="block text-xs sm:text-sm mb-1 sm:mb-2">Department</label>
                <Select
                  value={formData.departmentId}
                  onChange={(e) =>
                    setFormData({ ...formData, departmentId: e.target.value })
                  }
                >
                  <option value="">Select Department (optional)</option>
                  {departmentOptions.length > 0 ? (
                    departmentOptions.map((d) => (
                      <option key={d.value} value={d.value.toString()}>
                        {d.label}
                      </option>
                    ))
                  ) : (
                    <option value="" disabled>No departments available</option>
                  )}
                </Select>
              </div>

              <div>
                <label className="block text-xs sm:text-sm mb-1 sm:mb-2">Postgraduate Education Title</label>
                <CustomSelect
                  value={formData.postgraduateEducationId}
                  onChange={(value) =>
                    setFormData({ ...formData, postgraduateEducationId: value })
                  }
                  options={postgraduateEducationOptions}
                  placeholder="Select Postgraduate Education Title (optional)"
                  maxVisibleOptions={8}
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm mb-1 sm:mb-2">Campus</label>
                <Input value={assignedCampus} disabled />
              </div>

              <div>
                <label className="block text-xs sm:text-sm mb-1 sm:mb-2">First Name *</label>
                <Input
                  value={formData.firstName ?? ""}
                  onChange={(e) =>
                    setFormData({ ...formData, firstName: capitalizeFirstLetter(e.target.value) })
                  }
                  autoComplete="given-name"
                  required
                  disabled={isCreating}
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm mb-1 sm:mb-2">Middle Name</label>
                <Input
                  value={formData.middleName ?? ""}
                  onChange={(e) =>
                    setFormData({ ...formData, middleName: capitalizeFirstLetter(e.target.value) })
                  }
                  autoComplete="additional-name"
                  disabled={isCreating}
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm mb-1 sm:mb-2">Last Name *</label>
                <Input
                  value={formData.lastName ?? ""}
                  onChange={(e) =>
                    setFormData({ ...formData, lastName: capitalizeFirstLetter(e.target.value) })
                  }
                  autoComplete="family-name"
                  required
                  disabled={isCreating}
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm mb-1 sm:mb-2">ISMIS ID *</label>
                <Input
                  value={formData.ismisId}
                  onChange={(e) =>
                    setFormData({ ...formData, ismisId: e.target.value })
                  }
                  inputMode="numeric"
                  placeholder="e.g., 123456"
                  required
                  disabled={isCreating}
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm mb-1 sm:mb-2">Password *</label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={formData.password ?? ""}
                    onChange={(e) =>
                      setFormData({ ...formData, password: e.target.value })
                    }
                    required
                    minLength={8}
                    disabled={isCreating}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    disabled={isCreating}
                  >
                    {showPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs sm:text-sm mb-1 sm:mb-2">Email *</label>
                <Input
                  type="email"
                  value={formData.email ?? ""}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  placeholder="email@example.com"
                  required
                  disabled={isCreating}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs sm:text-sm mb-2 sm:mb-3 font-medium">
                System Access *
              </label>
              <p className="text-xs text-muted-foreground mb-2 sm:mb-3">
                Select which systems this user can access. A user can have access to multiple systems.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 sm:gap-3">
                {systemOptions.map((system) => (
                  <label
                    key={system.value}
                    className="flex items-center gap-2 p-2 sm:p-3 border rounded-lg cursor-pointer hover:bg-muted transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={formData.systems.includes(system.value)}
                      onChange={() => handleSystemToggle(system.value)}
                      className="w-4 h-4"
                      disabled={isCreating}
                    />
                    <span className="text-xs sm:text-sm">{system.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 pt-3 sm:pt-4 border-t border-border">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => router.back()}
                disabled={isCreating}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1"
                disabled={isCreating || isPending}
              >
                {isCreating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Create User
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
