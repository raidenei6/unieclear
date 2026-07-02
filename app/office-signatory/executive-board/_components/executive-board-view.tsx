"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2, UserPlus, Edit } from "lucide-react";
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
import { Select } from "@/components/shared/eclearance/Select";
import { ConfirmationDialog } from "@/components/shared/eclearance/ConfirmationDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/shared/eclearance/Card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shared/eclearance/Table";

interface ExecutiveBoardMember {
  id: number;
  position: string;
  name: string;
  email: string;
  ismisId: string;
  isActive: boolean;
  organization?: string;
  department?: string;
}

interface PositionOption {
  id: number;
  positionKey: string;
  title: string;
  isActive: boolean;
  sortOrder: number;
}

interface OrganizationOption {
  id: number;
  title: string;
  organizationCode: string;
  isActive: boolean;
}

interface DepartmentOption {
  id: number;
  departmentKey: string;
  title: string;
  isActive: boolean;
  sortOrder: number;
  collegeId?: number | null;
}

interface ExecutiveBoardViewProps {
  initialMembers: ExecutiveBoardMember[];
  positionOptions: PositionOption[];
  organizationOptions: OrganizationOption[];
  departmentOptions: DepartmentOption[];
  onCreateMember: (data: any) => Promise<{ message: string }>;
  onUpdateMember: (id: number, data: any) => Promise<{ message: string }>;
  onDeleteMember: (id: number) => Promise<{ message: string }>;
}

export function ExecutiveBoardView({
  initialMembers,
  positionOptions,
  organizationOptions,
  departmentOptions,
  onCreateMember,
  onUpdateMember,
  onDeleteMember,
}: ExecutiveBoardViewProps) {
  const [members, setMembers] = useState(initialMembers);
  const [isPending, startTransition] = useTransition();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<ExecutiveBoardMember | null>(null);
  const [formData, setFormData] = useState({
    position: "",
    firstName: "",
    lastName: "",
    middleName: "",
    email: "",
    ismisId: "",
    password: "",
    organizationId: "",
    departmentId: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const activePositions = positionOptions.filter((p) => p.isActive);

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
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
    // Password is only required for new members, not when editing
    if (!editingMember && !formData.password.trim()) {
      newErrors.password = "Password is required";
    } else if (formData.password.trim() && formData.password.length < 8) {
      newErrors.password = "Password must be at least 8 characters";
    } else if (formData.password.trim() && formData.password.length > 20) {
      newErrors.password = "Password must be at most 20 characters";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setSubmitError(null);

    startTransition(async () => {
      try {
        if (editingMember) {
          await onUpdateMember(editingMember.id, formData);
        } else {
          await onCreateMember(formData);
        }
        setIsModalOpen(false);
        setEditingMember(null);
        setFormData({
          position: "",
          firstName: "",
          lastName: "",
          middleName: "",
          email: "",
          ismisId: "",
          password: "",
          organizationId: "",
          departmentId: "",
        });
        // Refresh the page to get updated data
        window.location.reload();
      } catch (error) {
        console.error("Failed to save executive board member:", error);
        setSubmitError(error instanceof Error ? error.message : "Failed to save executive board member");
      }
    });
  };

  const handleEdit = (member: ExecutiveBoardMember) => {
    setEditingMember(member);
    // Parse the name to get first, last, and middle name
    const nameParts = member.name.split(", ");
    const lastName = nameParts[0] || "";
    const firstNameMiddle = nameParts[1] || "";
    const firstNameMiddleParts = firstNameMiddle.split(" ");
    const firstName = firstNameMiddleParts[0] || "";
    const middleName = firstNameMiddleParts.slice(1).join(" ") || "";

    setFormData({
      position: member.position,
      firstName,
      lastName,
      middleName,
      email: member.email,
      ismisId: member.ismisId,
      password: "",
      organizationId: "",
      departmentId: "",
    });
    setIsModalOpen(true);
  };

  const handleDelete = (id: number) => {
    setShowDeleteConfirm(id);
  };

  const handleConfirmDelete = () => {
    if (!showDeleteConfirm) return;

    startTransition(async () => {
      try {
        await onDeleteMember(showDeleteConfirm);
        setMembers(members.filter((m) => m.id !== showDeleteConfirm));
        setShowDeleteConfirm(null);
      } catch (error) {
        console.error("Failed to delete executive board member:", error);
        alert(error instanceof Error ? error.message : "Failed to delete executive board member");
      }
    });
  };

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="font-heading text-2xl font-semibold">Executive Board</h2>
          <p className="text-muted-foreground">Manage your organization's executive board members</p>
        </div>
        <Button onClick={() => setIsModalOpen(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Add Executive
        </Button>
      </div>

      <Card>
        <CardContent className="p-6">
          {members.length === 0 ? (
            <div className="text-center py-12">
              <UserPlus className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No executive board members yet</p>
              <p className="text-sm text-muted-foreground mt-2">
                Click "Add Executive" to create your first executive board member
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Position</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>ISMIS ID</TableHead>
                  <TableHead>Organization</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell className="font-medium">{member.position}</TableCell>
                    <TableCell>{member.name}</TableCell>
                    <TableCell>{member.email}</TableCell>
                    <TableCell>{member.ismisId}</TableCell>
                    <TableCell>{member.organization || "-"}</TableCell>
                    <TableCell>{member.department || "-"}</TableCell>
                    <TableCell>
                      <span
                        className={`px-2 py-1 rounded-full text-xs ${
                          member.isActive
                            ? "bg-green-100 text-green-700"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {member.isActive ? "Active" : "Inactive"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(member)}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDelete(member.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit Member Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <CardHeader>
              <CardTitle>
                {editingMember ? "Edit Executive Board Member" : "Add Executive Board Member"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                {submitError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-sm text-red-800">{submitError}</p>
                  </div>
                )}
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
                      Password {!editingMember && <span className="text-destructive">*</span>}
                    </label>
                    <Input
                      type="password"
                      value={formData.password}
                      onChange={(e) => handleChange("password", e.target.value)}
                      placeholder={editingMember ? "Leave blank to keep current password" : "Enter password (8-20 characters)"}
                      className={errors.password ? "border-destructive" : ""}
                    />
                    {errors.password && (
                      <p className="text-sm text-destructive mt-1">{errors.password}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Position Key (Optional)
                    </label>
                    <Select
                      value={formData.position}
                      onChange={(e) => handleChange("position", e.target.value)}
                      className={errors.position ? "border-destructive" : ""}
                    >
                      <option value="">Select position key</option>
                      {activePositions.map((position) => (
                        <option key={position.id} value={position.title}>
                          {position.title}
                        </option>
                      ))}
                    </Select>
                    {errors.position && (
                      <p className="text-sm text-destructive mt-1">{errors.position}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Organization (Optional)
                    </label>
                    <Select
                      value={formData.organizationId}
                      onChange={(e) => handleChange("organizationId", e.target.value)}
                      className={errors.organizationId ? "border-destructive" : ""}
                    >
                      <option value="">Select organization</option>
                      {organizationOptions.filter(o => o.isActive).map((org) => (
                        <option key={org.id} value={String(org.id)}>
                          {org.title} ({org.organizationCode})
                        </option>
                      ))}
                    </Select>
                    {errors.organizationId && (
                      <p className="text-sm text-destructive mt-1">{errors.organizationId}</p>
                    )}
                  </div>

                  {/* Show department dropdown only when position = Governor and organization = SSG */}
                  {formData.position === "Governor" && 
                   organizationOptions.find(o => String(o.id) === formData.organizationId)?.organizationCode === "SSG" && (
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium mb-2">
                        Department (Optional)
                      </label>
                      <Select
                        value={formData.departmentId}
                        onChange={(e) => handleChange("departmentId", e.target.value)}
                        className={errors.departmentId ? "border-destructive" : ""}
                      >
                        <option value="">Select department</option>
                        {departmentOptions.filter(d => d.isActive).map((dept) => (
                          <option key={dept.id} value={String(dept.id)}>
                            {dept.title}
                          </option>
                        ))}
                      </Select>
                      {errors.departmentId && (
                        <p className="text-sm text-destructive mt-1">{errors.departmentId}</p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-4 pt-4">
                  <Button type="submit" disabled={isPending}>
                    {isPending
                      ? (editingMember ? "Updating..." : "Creating...")
                      : (editingMember ? "Update Member" : "Create Member")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsModalOpen(false);
                      setEditingMember(null);
                      setFormData({
                        position: "",
                        firstName: "",
                        lastName: "",
                        middleName: "",
                        email: "",
                        ismisId: "",
                        password: "",
                        organizationId: "",
                        departmentId: "",
                      });
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      <ConfirmationDialog
        isOpen={!!showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Executive Board Member"
        message="Are you sure you want to delete this executive board member? This action cannot be undone."
        confirmText="Delete"
        variant="destructive"
        isSubmitting={isPending}
      />
    </div>
  );
}
