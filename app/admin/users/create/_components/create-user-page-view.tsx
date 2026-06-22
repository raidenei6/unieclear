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
}

export function CreateUserPageView({
  assignedCampus,
  officeOptions,
  systemOptions,
  roleOptions,
  postgraduateEducationOptions,
  departmentOptions,
  rankOptions,
}: CreateUserPageViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [formData, setFormData] = useState<{
    firstName: string;
    lastName: string;
    ismisId: string;
    password: string;
    email: string;
    role: string;
    roles: string[];
    campus: string;
    office: string;
    systems: string[];
    postgraduateEducationId: string;
    departmentId: string;
    rank: string;
  }>({
    firstName: "",
    lastName: "",
    ismisId: "",
    password: "",
    email: "",
    role: "office",
    roles: ["office"],
    campus: assignedCampus,
    office: "",
    systems: ["uecs"], // Default to UECS
    postgraduateEducationId: "",
    departmentId: "",
    rank: "",
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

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
    if (formData.roles.includes("office") && !formData.office) {
      setFormError("Office is required for office staff.");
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
            lastName: formData.lastName,
            ismisId: formData.ismisId,
            password: formData.password,
            email: formData.email,
            role: formData.role,
            roles: formData.roles,
            campus: formData.campus,
            office: formData.office,
            systems: formData.systems,
            postgraduateEducationId: formData.postgraduateEducationId ? parseInt(formData.postgraduateEducationId) : undefined,
            departmentId: formData.departmentId ? parseInt(formData.departmentId) : undefined,
            rank: formData.rank,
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
    <div className="p-8">
      <Card>
        <CardHeader>
          <CardTitle>User Information</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4">
                <p className="text-sm text-red-800 font-medium">{formError}</p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-sm mb-2">Roles *</label>
                <p className="text-sm text-muted-foreground mb-3">
                  Select which roles this user should have. A user can have multiple roles.
                </p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {roleOptions.map((role) => (
                    <label
                      key={role.value}
                      className="flex items-center gap-2 p-3 border rounded-lg cursor-pointer hover:bg-muted transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={formData.roles.includes(role.value)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setFormData({
                              ...formData,
                              roles: [...formData.roles, role.value],
                              role: role.value, // Set primary role for backward compatibility
                              office: role.value === "office" ? formData.office : "",
                            });
                          } else {
                            const newRoles = formData.roles.filter((r) => r !== role.value);
                            setFormData({
                              ...formData,
                              roles: newRoles,
                              role: newRoles[0] || "", // Update primary role
                              office: newRoles.includes("office") ? formData.office : "",
                            });
                          }
                        }}
                        className="w-4 h-4"
                        disabled={isCreating}
                      />
                      <span className="text-sm">{role.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm mb-2">First Name *</label>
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
                <label className="block text-sm mb-2">Last Name *</label>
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
                <label className="block text-sm mb-2">ISMIS ID *</label>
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
                <label className="block text-sm mb-2">Password *</label>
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
                <label className="block text-sm mb-2">Email *</label>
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

              <div>
                <label className="block text-sm mb-2">Campus</label>
                <Input value={assignedCampus} disabled />
              </div>

              {formData.roles.includes("office") && (
                <div>
                  <label className="block text-sm mb-2">Office *</label>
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
              )}

              {formData.roles.includes("mis_sub_admin") && (
                <>
                  <div>
                    <label className="block text-sm mb-2">Department</label>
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
                    <label className="block text-sm mb-2">Rank</label>
                    <Select
                      value={formData.rank}
                      onChange={(e) =>
                        setFormData({ ...formData, rank: e.target.value })
                      }
                    >
                      <option value="">Select Rank (optional)</option>
                      {rankOptions.length > 0 ? (
                        rankOptions.map((r) => (
                          <option key={r.value} value={r.value}>
                            {r.label}
                          </option>
                        ))
                      ) : (
                        <option value="" disabled>No ranks available</option>
                      )}
                    </Select>
                  </div>
                </>
              )}

              <div>
                <label className="block text-sm mb-2">Postgraduate Education Title</label>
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
            </div>

            <div>
              <label className="block text-sm mb-3 font-medium">
                System Access *
              </label>
              <p className="text-sm text-muted-foreground mb-3">
                Select which systems this user can access. A user can have access to multiple systems.
              </p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {systemOptions.map((system) => (
                  <label
                    key={system.value}
                    className="flex items-center gap-2 p-3 border rounded-lg cursor-pointer hover:bg-muted transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={formData.systems.includes(system.value)}
                      onChange={() => handleSystemToggle(system.value)}
                      className="w-4 h-4"
                      disabled={isCreating}
                    />
                    <span className="text-sm">{system.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-4 border-t border-border">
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
