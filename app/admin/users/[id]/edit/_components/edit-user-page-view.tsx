"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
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
import type { CreateUserResult } from "@/types/eclearance";

interface EditUserPageViewProps {
  userId: string;
  initialData: {
    firstName: string;
    lastName: string;
    ismisId: string;
    email: string;
    role: string;
    campus: string;
    office: string;
    systems: string[];
  };
  assignedCampus: string;
  officeOptions: { value: string; label: string }[];
  systemOptions: { value: string; label: string }[];
}

export function EditUserPageView({
  userId,
  initialData,
  assignedCampus,
  officeOptions,
  systemOptions,
}: EditUserPageViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [formData, setFormData] = useState<{
    firstName: string;
    lastName: string;
    email: string;
    role: string;
    office: string;
    systems: string[];
  }>({
    firstName: initialData.firstName,
    lastName: initialData.lastName,
    email: initialData.email,
    role: initialData.role,
    office: initialData.office,
    systems: initialData.systems,
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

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
    if (formData.role === "office" && !formData.office) {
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
            lastName: formData.lastName,
            email: formData.email,
            role: formData.role,
            office: formData.office,
            systems: formData.systems,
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
                <label className="block text-sm mb-2">Role</label>
                <CustomSelect
                  value={formData.role}
                  onChange={(value) => {
                    setFormData({
                      ...formData,
                      role: value,
                      office: value === "office" ? formData.office : "",
                    });
                  }}
                  options={[
                    { value: "office", label: "Office Staff" },
                    { value: "registrar", label: "Registrar" },
                    { value: "sds_admin", label: "SDS Admin" },
                    { value: "sao_admin", label: "SAO Admin" },
                    { value: "guard", label: "Guard" },
                    { value: "accreditation_admin", label: "Accreditation Admin" },
                    { value: "mis_director", label: "MIS Director" },
                    { value: "alumni_director", label: "Alumni Director" },
                    { value: "pio", label: "PIO" },
                    { value: "paragon", label: "Paragon" },
                    { value: "research_director", label: "Research Director" },
                    { value: "extension", label: "Extension" },
                    { value: "innovation", label: "Innovation" },
                  ]}
                  placeholder="Select Role"
                  disabled={isUpdating}
                  maxVisibleOptions={8}
                />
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
                <label className="block text-sm mb-2">Email (Optional)</label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  placeholder="email@example.com"
                  disabled={isUpdating}
                />
              </div>

              <div>
                <label className="block text-sm mb-2">Campus</label>
                <Input value={assignedCampus} disabled />
              </div>

              {formData.role === "office" && (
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
              )}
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
