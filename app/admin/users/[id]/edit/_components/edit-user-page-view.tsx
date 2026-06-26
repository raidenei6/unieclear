"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, Save } from "lucide-react";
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
import { REI_SUB_DEPARTMENTS } from "@/lib/constants";
import type { CreateUserResult } from "@/types/eclearance";

interface EditUserPageViewProps {
  userId: string;
  initialData: {
    firstName: string;
    middleName: string;
    lastName: string;
    ismisId: string;
    email: string;
    role: string;
    roles: string[];
    campus: string;
    office: string;
    reiSubDepartment: string;
    systems: string[];
    designationId: string;
    departmentId: string;
    postgraduateEducationId: string;
  };
  assignedCampus: string;
  officeOptions: { value: string; label: string }[];
  systemOptions: { value: string; label: string }[];
  roleOptions: { value: string; label: string }[];
  designationOptions: { value: string; label: string; key: string }[];
  departmentOptions: { value: number; label: string }[];
  postgraduateEducationOptions: { value: string; label: string }[];
}

export function EditUserPageView({
  userId,
  initialData,
  assignedCampus,
  officeOptions,
  systemOptions,
  roleOptions,
  designationOptions,
  departmentOptions,
  postgraduateEducationOptions,
}: EditUserPageViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [formData, setFormData] = useState<{
    firstName: string;
    middleName: string;
    lastName: string;
    email: string;
    roles: string[];
    office: string;
    reiSubDepartment: string;
    systems: string[];
    designationId: string;
    departmentId: string;
    postgraduateEducationId: string;
  }>({
    firstName: initialData.firstName,
    middleName: initialData.middleName || "",
    lastName: initialData.lastName,
    email: initialData.email,
    roles: initialData.roles.length > 0 ? initialData.roles : initialData.role ? [initialData.role] : [],
    office: initialData.office,
    reiSubDepartment: initialData.reiSubDepartment || "",
    systems: initialData.systems,
    designationId: initialData.designationId || "",
    departmentId: initialData.departmentId || "",
    postgraduateEducationId: initialData.postgraduateEducationId || "",
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  // Auto-set role when designation changes - use designation_key as role
  const handleDesignationChange = (designationId: string) => {
    const designation = designationOptions.find(d => d.value === designationId);
    const newRole = designation?.key || "office";
    setFormData((prev) => ({
      ...prev,
      designationId,
      roles: [newRole],
    }));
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

    setIsUpdating(true);
    startTransition(async () => {
      try {
        const response = await fetch(`/api/admin/users/${userId}/update`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            firstName: formData.firstName,
            middleName: formData.middleName,
            lastName: formData.lastName,
            email: formData.email,
            role: formData.roles[0] ?? "",
            roles: formData.roles,
            office: formData.office,
            reiSubDepartment: formData.reiSubDepartment || undefined,
            systems: formData.systems,
            designationId: formData.designationId ? parseInt(formData.designationId) : undefined,
            departmentId: formData.departmentId ? parseInt(formData.departmentId) : undefined,
            postgraduateEducationId: formData.postgraduateEducationId ? parseInt(formData.postgraduateEducationId) : undefined,
          }),
        });

        const result: CreateUserResult = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Failed to update user");
        }

        router.push("/admin/users");
      } catch (err) {
        setFormError(err instanceof Error ? err.message : "Failed to update user.");
      } finally {
        setIsUpdating(false);
      }
    });
  };

  const handleRoleToggle = (roleId: string) => {
    setFormData((prev) => {
      const nextRoles = prev.roles.includes(roleId)
        ? prev.roles.filter((r) => r !== roleId)
        : [...prev.roles, roleId];
      return {
        ...prev,
        roles: nextRoles,
        // Clear the office selection if "office" is no longer among the roles.
        office: nextRoles.includes("office") ? prev.office : "",
      };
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
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted-foreground">
        <ol className="flex items-center gap-2">
          <li>
            <Link href="/admin/dashboard" className="hover:text-foreground hover:underline">
              Admin
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href="/admin/users" className="hover:text-foreground hover:underline">
              User Management
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li className="font-medium text-foreground">Edit User</li>
        </ol>
      </nav>
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-semibold mb-2">
          Edit User
        </h1>
        <p className="text-muted-foreground">
          Update user information and system access for ISMIS ID: {initialData.ismisId}
        </p>
      </div>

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
              <div>
                <label className="block text-sm mb-2">Designation *</label>
                <p className="text-sm text-muted-foreground mb-3">
                  Select the user's job designation (e.g., Head, Director, Staff).
                </p>
                <Select
                  value={formData.designationId}
                  onChange={(e) => handleDesignationChange(e.target.value)}
                  required
                  disabled={isUpdating}
                >
                  <option value="">Select Designation</option>
                  {designationOptions.map((d) => (
                    <option key={d.value} value={d.value.toString()}>
                      {d.label}
                    </option>
                  ))}
                </Select>
              </div>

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
                  disabled={isUpdating}
                  maxVisibleOptions={8}
                />
              </div>

              {formData.office?.toLowerCase() === "rei" && (
                <div>
                  <label className="block text-sm mb-2">REI Sub-Department</label>
                  <Select
                    value={formData.reiSubDepartment}
                    onChange={(e) =>
                      setFormData({ ...formData, reiSubDepartment: e.target.value })
                    }
                    disabled={isUpdating}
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

              <div>
                <label className="block text-sm mb-2">Department</label>
                <Select
                  value={formData.departmentId}
                  onChange={(e) =>
                    setFormData({ ...formData, departmentId: e.target.value })
                  }
                  disabled={isUpdating}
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
                <label className="block text-sm mb-2">Postgraduate Education Title</label>
                <CustomSelect
                  value={formData.postgraduateEducationId}
                  onChange={(value) =>
                    setFormData({ ...formData, postgraduateEducationId: value })
                  }
                  options={postgraduateEducationOptions}
                  placeholder="Select Postgraduate Education Title (optional)"
                  disabled={isUpdating}
                  maxVisibleOptions={8}
                />
              </div>

              <div>
                <label className="block text-sm mb-2">Campus</label>
                <Input value={assignedCampus} disabled />
              </div>

              <div>
                <label className="block text-sm mb-2">First Name *</label>
                <Input
                  value={formData.firstName}
                  onChange={(e) =>
                    setFormData({ ...formData, firstName: e.target.value })
                  }
                  autoComplete="given-name"
                  required
                  disabled={isUpdating}
                />
              </div>

              <div>
                <label className="block text-sm mb-2">Middle Name</label>
                <Input
                  value={formData.middleName}
                  onChange={(e) =>
                    setFormData({ ...formData, middleName: e.target.value })
                  }
                  autoComplete="additional-name"
                  disabled={isUpdating}
                />
              </div>

              <div>
                <label className="block text-sm mb-2">Last Name *</label>
                <Input
                  value={formData.lastName}
                  onChange={(e) =>
                    setFormData({ ...formData, lastName: e.target.value })
                  }
                  autoComplete="family-name"
                  required
                  disabled={isUpdating}
                />
              </div>

              <div>
                <label className="block text-sm mb-2">ISMIS ID</label>
                <Input
                  value={initialData.ismisId}
                  disabled
                  className="bg-muted"
                />
              </div>

              <div>
                <label className="block text-sm mb-2">Email *</label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  placeholder="email@example.com"
                  required
                  disabled={isUpdating}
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
                      disabled={isUpdating}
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
                disabled={isUpdating}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1"
                disabled={isUpdating || isPending}
              >
                {isUpdating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Update User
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
