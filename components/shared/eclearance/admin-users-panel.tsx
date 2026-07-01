"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Edit, Plus, Save, Search, Trash2, X, AlertTriangle } from "lucide-react";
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
import { Pagination } from "@/components/shared/eclearance/Pagination";
import {
  CAMPUSES,
  COURSES,
  OFFICE_DEPARTMENTS,
  REI_SUB_DEPARTMENTS,
  USER_STATUSES,
  YEAR_LEVELS,
} from "@/lib/constants";
import { getAccountLoginId } from "@/lib/user-account";
import { BISU_STUDENT_EMAIL_DOMAIN } from "@/lib/constants";
import type { AdminUser, CreateUserInput, CreateUserResult } from "@/types/eclearance";

interface AdminUsersPanelProps {
  initialUsers: AdminUser[];
  onCreateUser: (data: CreateUserInput) => Promise<CreateUserResult>;
  onDeleteUser?: (userId: number, role: string) => Promise<{ message: string }>;
  onDeleteAllUsers?: () => Promise<{ message: string; deletedCount: number }>;
  basePath?: string;
  showTitle?: boolean;
  /** Campus assigned by Super Admin; locks create form and hides campus filter */
  fixedCampus?: string;
  /** Campus offices for the Office Staff dropdown (DB-driven). Falls back to the
   *  legacy OFFICE_DEPARTMENTS constant when not provided. */
  officeOptions?: { value: string; label: string }[];
  /** Campus departments for the Department dropdown (DB-driven). */
  departmentOptions?: { value: number; label: string }[];
  /** Campus ranks for the Rank dropdown (DB-driven). */
  rankOptions?: { value: string; label: string }[];
  /** Role options for the Role dropdown (DB-driven). */
  roleOptions?: { value: string; label: string }[];
  /** Designation options for the Designation dropdown (DB-driven). */
  designationOptions?: { value: number; label: string }[];
}

const emptyForm: CreateUserInput = {
  name: "",
  firstName: "",
  lastName: "",
  password: "",
  email: "",
  role: "office",
  roles: ["office"],
  campus: CAMPUSES[0].value,
  studentId: "",
  ismisId: "",
  college: "",
  course: "",
  year: "",
  office: "",
  departmentId: undefined,
  rank: "",
  designationId: undefined,
  reiSubDepartment: "",
};

export function AdminUsersPanel({
  initialUsers,
  onCreateUser,
  onDeleteUser,
  onDeleteAllUsers,
  basePath = "/admin/dashboard",
  showTitle = true,
  fixedCampus,
  officeOptions,
  departmentOptions,
  rankOptions,
  roleOptions,
  designationOptions,
}: AdminUsersPanelProps) {
  const router = useRouter();
  const officeChoices =
    officeOptions && officeOptions.length > 0
      ? officeOptions
      : OFFICE_DEPARTMENTS.map((o) => ({ value: o.value, label: o.label }));
  const departmentChoices = departmentOptions ?? [];
  const rankChoices = rankOptions ?? [];
  const roleChoices = roleOptions ?? [];
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [users, setUsers] = useState(initialUsers);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState<CreateUserInput>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<CreateUserResult | null>(
    null
  );
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [userToDelete, setUserToDelete] = useState<AdminUser | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showDeleteAllModal, setShowDeleteAllModal] = useState(false);
  const [deleteAllError, setDeleteAllError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const PAGE_SIZE = 5;
  const totalPages = Math.max(1, Math.ceil(users.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedUsers = users.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  useEffect(() => {
    setUsers(initialUsers);
    setPage(1);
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
    setCreateSuccess(null);
  };

  const openCreateModal = () => {
    setFormData({
      ...emptyForm,
      campus: fixedCampus ?? CAMPUSES[0].value,
    });
    setCreateSuccess(null);
    setShowCreateModal(true);
  };

  const handleSubmitUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setCreateSuccess(null);
    startTransition(async () => {
      try {
        const result = await onCreateUser(formData);
        setCreateSuccess(result);
        router.refresh();
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : "Failed to create user."
        );
      }
    });
  };

  const handleDeleteClick = (user: AdminUser) => {
    setUserToDelete(user);
    setShowDeleteModal(true);
    setDeleteError(null);
  };

  const handleDeleteConfirm = async () => {
    if (!userToDelete || !onDeleteUser) return;

    setDeleteError(null);
    startTransition(async () => {
      try {
        await onDeleteUser(userToDelete.id, userToDelete.role);
        setShowDeleteModal(false);
        setUserToDelete(null);
        router.refresh();
      } catch (err) {
        setDeleteError(
          err instanceof Error ? err.message : "Failed to delete user."
        );
      }
    });
  };

  const closeDeleteModal = () => {
    setShowDeleteModal(false);
    setUserToDelete(null);
    setDeleteError(null);
  };

  const handleDeleteAllClick = () => {
    setShowDeleteAllModal(true);
    setDeleteAllError(null);
  };

  const handleDeleteAllConfirm = async () => {
    if (!onDeleteAllUsers) return;

    setDeleteAllError(null);
    startTransition(async () => {
      try {
        await onDeleteAllUsers();
        setShowDeleteAllModal(false);
        router.refresh();
      } catch (err) {
        setDeleteAllError(
          err instanceof Error ? err.message : "Failed to delete all users."
        );
      }
    });
  };

  const closeDeleteAllModal = () => {
    setShowDeleteAllModal(false);
    setDeleteAllError(null);
  };

  return (
    <>
      <Card className={showTitle ? "mt-4 sm:mt-6 md:mt-8" : ""}>
        <CardHeader className="pb-3 sm:pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            {showTitle && <CardTitle className="text-base sm:text-lg md:text-xl">Created Users</CardTitle>}
            {!showTitle && <CardTitle className="text-base sm:text-lg md:text-xl">Users</CardTitle>}
            <div className="flex gap-2">
              {onDeleteAllUsers && users.length > 0 && (
                <Button size="sm" variant="destructive" onClick={handleDeleteAllClick}>
                  <Trash2 className="w-4 h-4" />
                  Delete All
                </Button>
              )}
              <Button size="sm" onClick={() => router.push('/admin/users/create')}>
                <Plus className="w-4 h-4" />
                Create User
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex flex-col lg:flex-row gap-2 sm:gap-3 mb-4 sm:mb-6">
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
              <option value="office">Office Staff</option>
              <option value="registrar">Registrar</option>
              <option value="sds_admin">SDS Admin</option>
              <option value="sao_admin">SAO Admin</option>
              <option value="guard">Guard</option>
              <option value="accreditation_admin">Accreditation Admin</option>
              <option value="mis_director">MIS Director</option>
              <option value="alumni_director">Alumni Director</option>
              <option value="pio">PIO</option>
              <option value="paragon">Paragon</option>
              <option value="research_director">Research Director</option>
              <option value="extension">Extension</option>
              <option value="innovation">Innovation</option>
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
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead className="hidden sm:table-cell">ID</TableHead>
                      <TableHead className="hidden md:table-cell">Designation</TableHead>
                      <TableHead className="hidden lg:table-cell">Office</TableHead>
                      <TableHead className="hidden xl:table-cell">REI Sub-Department</TableHead>
                      <TableHead className="hidden xl:table-cell">Department</TableHead>
                      <TableHead className="hidden xl:table-cell">College</TableHead>
                      <TableHead className="hidden xl:table-cell">Postgraduate Education</TableHead>
                      <TableHead className="hidden lg:table-cell">System Access</TableHead>
                      {!fixedCampus && <TableHead className="hidden md:table-cell">Campus</TableHead>}
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedUsers.map((user) => (
                      <TableRow key={getAccountLoginId(user)}>
                        <TableCell className="font-medium">{user.name}</TableCell>
                        <TableCell className="font-mono hidden sm:table-cell">
                          {getAccountLoginId(user)}
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          {user.designation || "-"}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          {user.officeTitle || "-"}
                        </TableCell>
                        <TableCell className="hidden xl:table-cell">
                          {user.reiSubDepartment || "-"}
                        </TableCell>
                        <TableCell className="hidden xl:table-cell">
                          {user.department || "-"}
                        </TableCell>
                        <TableCell className="hidden xl:table-cell">
                          {user.college || "-"}
                        </TableCell>
                        <TableCell className="hidden xl:table-cell">
                          {user.postgraduateTitle || "-"}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          {user.systemAccess && user.systemAccess.length > 0
                            ? user.systemAccess.join(", ")
                            : "-"}
                        </TableCell>
                        {!fixedCampus && <TableCell className="hidden md:table-cell">{user.campus}</TableCell>}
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
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => router.push(`/admin/users/${getAccountLoginId(user)}/edit`)}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            {onDeleteUser && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeleteClick(user)}
                              >
                                <Trash2 className="w-4 h-4 text-error" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            <Pagination
              page={currentPage}
              pageSize={PAGE_SIZE}
              totalItems={users.length}
              onPageChange={setPage}
            />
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
                  <div className="rounded-lg border border-red-200 bg-red-50 p-4">
                    <p className="text-sm text-red-800 font-medium">{formError}</p>
                  </div>
                )}
                {createSuccess && (
                  <div className="rounded-lg border border-success/30 bg-success/10 p-4 text-sm space-y-2">
                    <p className="text-foreground">{createSuccess.message}</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={closeModal}
                    >
                      Done
                    </Button>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-sm mb-2">Designation *</label>
                    <p className="text-sm text-muted-foreground mb-3">
                      Select the user's job designation (e.g., Head, Director, Staff).
                    </p>
                    <Select
                      value={formData.designationId?.toString() ?? ""}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          designationId: e.target.value ? parseInt(e.target.value) : undefined,
                        })
                      }
                      required
                      disabled={!!createSuccess}
                    >
                      <option value="">Select Designation</option>
                      {designationOptions && designationOptions.length > 0 ? (
                        designationOptions.map((d) => (
                          <option key={d.value} value={d.value.toString()}>
                            {d.label}
                          </option>
                        ))
                      ) : (
                        <>
                          <option value="1">Head</option>
                          <option value="2">Director</option>
                          <option value="3">Staff</option>
                          <option value="4">Assistant</option>
                          <option value="5">Coordinator</option>
                          <option value="6">Supervisor</option>
                        </>
                      )}
                    </Select>
                  </div>
                  <div>
                    <label className="block text-sm mb-2">
                      First Name *
                    </label>
                    <Input
                      value={formData.firstName ?? ""}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          firstName: e.target.value,
                        })
                      }
                      autoComplete="given-name"
                      required
                      disabled={!!createSuccess}
                    />
                  </div>
                  <div>
                    <label className="block text-sm mb-2">
                      Last Name *
                    </label>
                    <Input
                      value={formData.lastName ?? ""}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          lastName: e.target.value,
                        })
                      }
                      autoComplete="family-name"
                      required
                      disabled={!!createSuccess}
                    />
                  </div>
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
                  <div>
                    <label className="block text-sm mb-2">Password *</label>
                    <Input
                      type="password"
                      value={formData.password ?? ""}
                      onChange={(e) =>
                        setFormData({ ...formData, password: e.target.value })
                      }
                      required
                      minLength={8}
                      disabled={!!createSuccess}
                    />
                  </div>
                  <div>
                    <label className="block text-sm mb-2">Email (Optional)</label>
                    <Input
                      type="email"
                      value={formData.email ?? ""}
                      onChange={(e) =>
                        setFormData({ ...formData, email: e.target.value })
                      }
                      placeholder="email@example.com"
                      disabled={!!createSuccess}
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
                      {officeChoices.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  {formData.office?.toLowerCase() === "rei" && (
                    <div>
                      <label className="block text-sm mb-2">REI Sub-Department</label>
                      <Select
                        value={formData.reiSubDepartment ?? ""}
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
                  <div>
                    <label className="block text-sm mb-2">Department</label>
                    <Select
                      value={formData.departmentId?.toString() ?? ""}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          departmentId: e.target.value ? parseInt(e.target.value) : undefined,
                        })
                      }
                    >
                      <option value="">Select Department (optional)</option>
                      {departmentChoices.length > 0 ? (
                        departmentChoices.map((d) => (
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
                      value={formData.rank ?? ""}
                      onChange={(e) =>
                        setFormData({ ...formData, rank: e.target.value })
                      }
                    >
                      <option value="">Select Rank (optional)</option>
                      {rankChoices.length > 0 ? (
                        rankChoices.map((r) => (
                          <option key={r.value} value={r.value}>
                            {r.label}
                          </option>
                        ))
                      ) : (
                        <option value="" disabled>No ranks available</option>
                      )}
                    </Select>
                  </div>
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
                  <Button
                    type="submit"
                    className="flex-1"
                    disabled={isPending || !!createSuccess}
                  >
                    <Save className="w-4 h-4" />
                    {isPending ? "Creating..." : "Create User"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {showDeleteModal && userToDelete && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Confirm Delete User</CardTitle>
            </CardHeader>
            <CardContent>
              {deleteError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 mb-4">
                  <p className="text-sm text-red-800 font-medium">{deleteError}</p>
                </div>
              )}
              <p className="text-sm text-muted-foreground mb-6">
                Are you sure you want to delete <strong>{userToDelete.name}</strong>?<br />
                <span className="text-xs">
                  Role: {userToDelete.role}
                  {userToDelete.designation && ` • Designation: ${userToDelete.designation}`}
                  {userToDelete.officeTitle && ` • Office: ${userToDelete.officeTitle}`}
                  {userToDelete.department && ` • Department: ${userToDelete.department}`}
                </span>
                <br />
                This action cannot be undone.
              </p>
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={closeDeleteModal}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={handleDeleteConfirm}
                  disabled={isPending}
                >
                  {isPending ? "Deleting..." : "Delete"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {showDeleteAllModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-destructive" />
                Confirm Delete All Users
              </CardTitle>
            </CardHeader>
            <CardContent>
              {deleteAllError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 mb-4">
                  <p className="text-sm text-red-800 font-medium">{deleteAllError}</p>
                </div>
              )}
              <p className="text-sm text-muted-foreground mb-6">
                Are you sure you want to delete <strong>all {users.length} users</strong>? This action cannot be undone and will permanently remove all user accounts.
              </p>
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={closeDeleteAllModal}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={handleDeleteAllConfirm}
                  disabled={isPending}
                >
                  {isPending ? "Deleting..." : "Delete All"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
