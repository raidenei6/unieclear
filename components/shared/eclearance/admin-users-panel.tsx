"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Edit, Plus, Save, Search, Trash2, X } from "lucide-react";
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
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
import { Select } from "@/components/shared/eclearance/Select";
import { Badge } from "@/components/shared/eclearance/Badge";
import {
  CAMPUSES,
  COURSES,
  OFFICE_DEPARTMENTS,
  USER_STATUSES,
  YEAR_LEVELS,
} from "@/lib/constants";
import { getAccountLoginId } from "@/lib/user-account";
import type { AdminUser, CreateUserInput } from "@/types/eclearance";

interface AdminUsersPanelProps {
  initialUsers: AdminUser[];
  onCreateUser: (data: CreateUserInput) => Promise<void>;
  basePath?: string;
  showTitle?: boolean;
  /** Campus assigned by Super Admin; locks create form and hides campus filter */
  fixedCampus?: string;
}

const emptyForm: CreateUserInput = {
  name: "",
  password: "",
  role: "student",
  campus: CAMPUSES[0].value,
  studentId: "",
  ismisId: "",
  college: "",
  course: "",
  year: "",
  office: "",
};

export function AdminUsersPanel({
  initialUsers,
  onCreateUser,
  basePath = "/admin/dashboard",
  showTitle = true,
  fixedCampus,
}: AdminUsersPanelProps) {
  const router = useRouter();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [users, setUsers] = useState(initialUsers);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState<CreateUserInput>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setUsers(initialUsers);
  }, [initialUsers]);

  const pushParams = (updates: Record<string, string | undefined>) => {
    const urlParams = new URLSearchParams(params.toString());
    Object.entries(updates).forEach(([k, v]) => {
      if (v && v !== "all") urlParams.set(k, v);
      else urlParams.delete(k);
    });
    startTransition(() => {
      router.replace(`${basePath}?${urlParams.toString()}`, { scroll: false });
    });
  };

  const closeModal = () => {
    setShowCreateModal(false);
    setFormData({
      ...emptyForm,
      campus: fixedCampus ?? CAMPUSES[0].value,
    });
    setFormError(null);
  };

  const openCreateModal = () => {
    setFormData({
      ...emptyForm,
      campus: fixedCampus ?? CAMPUSES[0].value,
    });
    setShowCreateModal(true);
  };

  const handleSubmitUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    startTransition(async () => {
      try {
        await onCreateUser(formData);
        closeModal();
        router.refresh();
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : "Failed to create user."
        );
      }
    });
  };

  return (
    <>
      <Card className={showTitle ? "mt-8" : ""}>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            {showTitle && <CardTitle>Created Users</CardTitle>}
            {!showTitle && <CardTitle>Users</CardTitle>}
            <Button size="sm" onClick={openCreateModal}>
              <Plus className="w-4 h-4" />
              Create User
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col lg:flex-row gap-4 mb-6">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or ID..."
                defaultValue={params.get("q") ?? ""}
                onChange={(e) => pushParams({ q: e.target.value || undefined })}
                className="pl-10"
              />
            </div>
            <Select
              className="w-full lg:w-44"
              defaultValue={params.get("role") ?? "all"}
              onChange={(e) => pushParams({ role: e.target.value })}
            >
              <option value="all">All Roles</option>
              <option value="student">Student</option>
              <option value="office">Office Staff</option>
              <option value="registrar">Registrar</option>
            </Select>
            {!fixedCampus && (
              <Select
                className="w-full lg:w-44"
                defaultValue={params.get("campus") ?? "all"}
                onChange={(e) => pushParams({ campus: e.target.value })}
              >
                <option value="all">All Campuses</option>
                {CAMPUSES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            )}
            <Select
              className="w-full lg:w-40"
              defaultValue={params.get("status") ?? "all"}
              onChange={(e) => pushParams({ status: e.target.value })}
            >
              <option value="all">All Status</option>
              {USER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </div>

          <div className={isPending ? "opacity-60 pointer-events-none" : ""}>
            {users.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No users match your filters.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>ID</TableHead>
                    <TableHead>Role</TableHead>
                    {!fixedCampus && <TableHead>Campus</TableHead>}
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => (
                    <TableRow key={getAccountLoginId(user)}>
                      <TableCell className="font-medium">{user.name}</TableCell>
                      <TableCell className="font-mono">
                        {getAccountLoginId(user)}
                      </TableCell>
                      <TableCell>{user.role}</TableCell>
                      {!fixedCampus && <TableCell>{user.campus}</TableCell>}
                      <TableCell>
                        <Badge
                          variant={
                            user.status === "Active" ? "active" : "inactive"
                          }
                        >
                          {user.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="ghost" size="sm">
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="sm">
                            <Trash2 className="w-4 h-4 text-error" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </CardContent>
      </Card>

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Create New User</CardTitle>
                <button
                  type="button"
                  onClick={closeModal}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmitUser} className="space-y-6">
                {formError && (
                  <p className="text-sm text-error text-center">{formError}</p>
                )}
                {formData.role === "student" && (
                  <p className="text-sm text-muted-foreground">
                    Student details are loaded from the uploaded roster. Enter only the School ID and password.
                  </p>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm mb-2">Role *</label>
                    <Select
                      value={formData.role}
                      onChange={(e) => {
                        const role = e.target.value;
                        setFormData({
                          ...formData,
                          role,
                          studentId: role === "student" ? formData.studentId : "",
                          ismisId:
                            role === "office" || role === "registrar"
                              ? formData.ismisId
                              : "",
                          college: "",
                          office: role === "office" ? formData.office : "",
                        });
                      }}
                    >
                      <option value="student">Student</option>
                      <option value="office">Office Staff</option>
                      <option value="registrar">Registrar</option>
                    </Select>
                  </div>
                  {formData.role !== "student" && (
                    <div>
                      <label className="block text-sm mb-2">Full Name *</label>
                      <Input
                        value={formData.name}
                        onChange={(e) =>
                          setFormData({ ...formData, name: e.target.value })
                        }
                        required
                      />
                    </div>
                  )}
                  {formData.role === "student" && (
                    <div>
                      <label className="block text-sm mb-2">School ID *</label>
                      <Input
                        value={formData.studentId}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            studentId: e.target.value,
                          })
                        }
                        inputMode="numeric"
                        placeholder="e.g., 527190"
                        required
                      />
                    </div>
                  )}
                  {(formData.role === "office" ||
                    formData.role === "registrar") && (
                    <div>
                      <label className="block text-sm mb-2">ISMIS ID *</label>
                      <Input
                        value={formData.ismisId}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            ismisId: e.target.value,
                          })
                        }
                        inputMode="numeric"
                        placeholder="e.g., 123456"
                        required
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-sm mb-2">Password *</label>
                    <Input
                      type="password"
                      value={formData.password}
                      onChange={(e) =>
                        setFormData({ ...formData, password: e.target.value })
                      }
                      required
                      minLength={8}
                    />
                  </div>
                  {fixedCampus ? (
                    <div>
                      <label className="block text-sm mb-2">Campus</label>
                      <Input value={fixedCampus} disabled />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-sm mb-2">Campus *</label>
                      <Select
                        value={formData.campus}
                        onChange={(e) =>
                          setFormData({ ...formData, campus: e.target.value })
                        }
                      >
                        {CAMPUSES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </Select>
                    </div>
                  )}
                  {formData.role === "office" && (
                    <div>
                      <label className="block text-sm mb-2">Office *</label>
                      <Select
                        value={formData.office}
                        onChange={(e) =>
                          setFormData({ ...formData, office: e.target.value })
                        }
                        required
                      >
                        <option value="">Select Office</option>
                        {OFFICE_DEPARTMENTS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </Select>
                    </div>
                  )}
                </div>
                <div className="flex gap-3 pt-4 border-t border-border">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={closeModal}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" className="flex-1" disabled={isPending}>
                    <Save className="w-4 h-4" />
                    {isPending ? "Creating..." : "Create User"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
