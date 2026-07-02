"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, Plus, UserPlus, Trash2, Edit, ShieldCheck, ShieldOff } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shared/eclearance/Table";
import { Input } from "@/components/shared/eclearance/Input";
import { Button } from "@/components/shared/eclearance/Button";
import { Badge } from "@/components/shared/eclearance/Badge";
import { Dialog } from "@/components/shared/eclearance/Dialog";
import { Select } from "@/components/shared/eclearance/Select";
import { ConfirmationDialog } from "@/components/shared/eclearance/ConfirmationDialog";
import type { AdminUser } from "@/types/eclearance";

interface OfficeUsersPageViewProps {
  initialUsers: AdminUser[];
  assignedCampus: string;
  assignedOffice: string;
  onDeleteSubUser: (userId: number) => Promise<{ message: string }>;
  onCreateSubUser: (data: any) => Promise<any>;
  designationOptions: Array<{ value: string; label: string; key: string }>;
  organizationOptions?: Array<{ value: string; label: string; code: string }>;
  positionOptions?: Array<{ value: string; label: string; key: string }>;
  isStudentOrgOffice?: boolean;
  isStudentGovernmentOffice?: boolean;
}

export function OfficeUsersPageView({
  initialUsers,
  assignedCampus,
  assignedOffice,
  onDeleteSubUser,
  onCreateSubUser,
  designationOptions,
  organizationOptions = [],
  positionOptions = [],
  isStudentOrgOffice = false,
  isStudentGovernmentOffice = false,
}: OfficeUsersPageViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    middleName: "",
    email: "",
    ismisId: "",
    organizationId: "",
    positionId: "",
    password: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<{ userId: number; userName: string } | null>(null);

  const filteredUsers = initialUsers.filter((user) => {
    const matchesSearch =
      user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (user.email && user.email.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (user.ismisId && user.ismisId.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus = statusFilter === "" || user.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const handleDeleteUser = (userId: number, userName: string) => {
    setShowDeleteConfirm({ userId, userName });
  };

  const handleConfirmDelete = () => {
    if (!showDeleteConfirm) return;

    startTransition(async () => {
      try {
        await onDeleteSubUser(showDeleteConfirm.userId);
        setShowDeleteConfirm(null);
        router.refresh();
      } catch (error) {
        console.error("Failed to delete user:", error);
        alert(error instanceof Error ? error.message : "Failed to delete user");
      }
    });
  };

  const handleChange = (field: string, value: string | boolean) => {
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
    if (!formData.password) {
      newErrors.password = "Password is required";
    } else if (formData.password.length < 8) {
      newErrors.password = "Password must be at least 8 characters";
    } else if (formData.password.length > 20) {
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

    startTransition(async () => {
      try {
        await onCreateSubUser({
          firstName: formData.firstName,
          lastName: formData.lastName,
          middleName: formData.middleName || undefined,
          email: formData.email,
          ismisId: formData.ismisId,
          organizationId: formData.organizationId ? Number(formData.organizationId) : undefined,
          positionId: formData.positionId ? Number(formData.positionId) : undefined,
          password: formData.password,
          isCountersigner: false,
        });
        
        setIsModalOpen(false);
        setFormData({
          firstName: "",
          lastName: "",
          middleName: "",
          email: "",
          ismisId: "",
          organizationId: "",
          positionId: "",
          password: "",
        });
        router.refresh();
      } catch (error) {
        console.error("Failed to create sub-user:", error);
        alert(error instanceof Error ? error.message : "Failed to create sub-user");
      }
    });
  };

  const handleAddUser = () => {
    setIsModalOpen(true);
  };

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">
          Signatories Management
        </h1>
        <p className="text-muted-foreground">
          Manage signatories for {assignedOffice} office in {assignedCampus}
        </p>
      </div>

      {/* Actions Bar */}
      <Card className="mb-6">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="flex items-center gap-4 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name, email, or ISMIS ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-4 py-2 border rounded-md bg-background"
              >
                <option value="">All Status</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <Button onClick={handleAddUser}>
              <UserPlus className="w-4 h-4 mr-2" />
              Add Signatory
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Users Table */}
      <Card>
        <CardHeader>
          <CardTitle>Signatories ({filteredUsers.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredUsers.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {initialUsers.length === 0
                ? "No signatories found. Add your first signatory to get started."
                : "No signatories match your search criteria."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>ISMIS ID</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Position/Organization</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">{user.name}</TableCell>
                      <TableCell>{user.email || "-"}</TableCell>
                      <TableCell className="font-mono">{user.ismisId || "-"}</TableCell>
                      <TableCell>
                        <Badge variant="default">{user.role}</Badge>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">
                          {user.organization && user.position
                            ? `${user.organization} (${user.position})`
                            : user.organization || user.position || "-"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={user.status === "Active" ? "active" : "inactive"}>
                          {user.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Button variant="ghost" size="sm">
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-destructive"
                            onClick={() => handleDeleteUser(user.id, user.name)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Sub-User Modal */}
      <Dialog
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Create Signatory"
      >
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
                Password <span className="text-destructive">*</span>
              </label>
              <Input
                type="password"
                value={formData.password}
                onChange={(e) => handleChange("password", e.target.value)}
                placeholder="Enter password (8-20 characters)"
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
                value={formData.positionId}
                onChange={(e) => handleChange("positionId", e.target.value)}
                className={errors.positionId ? "border-destructive" : ""}
              >
                <option value="">Select position key</option>
                {positionOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
              {errors.positionId && (
                <p className="text-sm text-destructive mt-1">{errors.positionId}</p>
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
                {organizationOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label} ({option.code})
                  </option>
                ))}
              </Select>
              {errors.organizationId && (
                <p className="text-sm text-destructive mt-1">{errors.organizationId}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4 pt-4">
            <Button type="submit" disabled={isPending}>
              {isPending ? "Creating..." : "Create Signatory"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmationDialog
        isOpen={!!showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Signatory"
        message={`Are you sure you want to delete ${showDeleteConfirm?.userName}? This action cannot be undone.`}
        confirmText="Delete"
        variant="destructive"
        isSubmitting={isPending}
      />
    </div>
  );
}
