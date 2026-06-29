"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, UserPlus, ShieldCheck } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import { Input } from "@/components/shared/eclearance/Input";
import { Button } from "@/components/shared/eclearance/Button";
import { Select } from "@/components/shared/eclearance/Select";
import { Breadcrumb } from "@/components/shared/eclearance/Breadcrumb";

interface CreateOfficeSubUserPageViewProps {
  assignedCampus: string;
  assignedOffice: string;
  designationOptions: Array<{ value: string; label: string; key: string }>;
  onCreateSubUser: (data: any) => Promise<any>;
}

export function CreateOfficeSubUserPageView({
  assignedCampus,
  assignedOffice,
  designationOptions,
  onCreateSubUser,
}: CreateOfficeSubUserPageViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    middleName: "",
    email: "",
    ismisId: "",
    designation: "",
    isCountersigner: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Clear error for this field when user starts typing
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.firstName.trim()) {
      newErrors.firstName = "First name is required";
    }
    if (!formData.lastName.trim()) {
      newErrors.lastName = "Last name is required";
    }
    if (!formData.email.trim()) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "Invalid email format";
    }
    if (!formData.ismisId.trim()) {
      newErrors.ismisId = "ISMIS ID is required";
    }
    if (!formData.designation) {
      newErrors.designation = "Designation is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    startTransition(async () => {
      try {
        await onCreateSubUser({
          firstName: formData.firstName,
          lastName: formData.lastName,
          middleName: formData.middleName || undefined,
          email: formData.email,
          ismisId: formData.ismisId,
          designationId: formData.designation ? Number(formData.designation) : undefined,
          password: undefined, // Will be set by admin or user
          isCountersigner: formData.isCountersigner,
        });
        
        router.push("/office/users");
      } catch (error) {
        console.error("Failed to create sub-user:", error);
        alert(error instanceof Error ? error.message : "Failed to create sub-user");
      }
    });
  };

  const goBack = () => {
    router.push("/office/users");
  };

  return (
    <div className="p-8">
      <Breadcrumb
        items={[
          { label: "Sub-Users", href: "/office/users" },
          { label: "Create Sub-User" },
        ]}
      />

      <div className="mb-6">
        <Button
          variant="outline"
          onClick={goBack}
          className="mb-4"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Sub-Users
        </Button>
        
        <h1 className="font-heading text-2xl font-semibold mb-2">
          Create Sub-User
        </h1>
        <p className="text-muted-foreground">
          Add a new sub-user for {assignedOffice} office in {assignedCampus}
        </p>
      </div>

      <Card className="max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="w-5 h-5" />
            Sub-User Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  First Name <span className="text-destructive">*</span>
                </label>
                <Input
                  value={formData.firstName}
                  onChange={(e) => handleChange("firstName", e.target.value)}
                  placeholder="Enter first name"
                  className={errors.firstName ? "border-destructive" : ""}
                />
                {errors.firstName && (
                  <p className="text-sm text-destructive mt-1">{errors.firstName}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Last Name <span className="text-destructive">*</span>
                </label>
                <Input
                  value={formData.lastName}
                  onChange={(e) => handleChange("lastName", e.target.value)}
                  placeholder="Enter last name"
                  className={errors.lastName ? "border-destructive" : ""}
                />
                {errors.lastName && (
                  <p className="text-sm text-destructive mt-1">{errors.lastName}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Middle Name (Optional)
                </label>
                <Input
                  value={formData.middleName}
                  onChange={(e) => handleChange("middleName", e.target.value)}
                  placeholder="Enter middle name"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Email <span className="text-destructive">*</span>
                </label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleChange("email", e.target.value)}
                  placeholder="Enter email address"
                  className={errors.email ? "border-destructive" : ""}
                />
                {errors.email && (
                  <p className="text-sm text-destructive mt-1">{errors.email}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  ISMIS ID <span className="text-destructive">*</span>
                </label>
                <Input
                  value={formData.ismisId}
                  onChange={(e) => handleChange("ismisId", e.target.value)}
                  placeholder="Enter ISMIS ID"
                  className={errors.ismisId ? "border-destructive" : ""}
                />
                {errors.ismisId && (
                  <p className="text-sm text-destructive mt-1">{errors.ismisId}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Designation <span className="text-destructive">*</span>
                </label>
                <Select
                  value={formData.designation}
                  onChange={(e) => handleChange("designation", e.target.value)}
                  className={errors.designation ? "border-destructive" : ""}
                >
                  <option value="">Select designation</option>
                  {designationOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
                {errors.designation && (
                  <p className="text-sm text-destructive mt-1">{errors.designation}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="isCountersigner"
                checked={formData.isCountersigner}
                onChange={(e) => setFormData((prev) => ({ ...prev, isCountersigner: e.target.checked }))}
                className="w-4 h-4 rounded border-gray-300"
              />
              <label htmlFor="isCountersigner" className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <ShieldCheck className="w-4 h-4" />
                This user can countersign clearances
              </label>
            </div>

            <div className="flex items-center gap-4 pt-4">
              <Button type="submit" disabled={isPending}>
                {isPending ? "Creating..." : "Create Sub-User"}
              </Button>
              <Button type="button" variant="outline" onClick={goBack}>
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
