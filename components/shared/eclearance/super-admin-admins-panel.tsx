"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Plus, Save, Search, X } from "lucide-react";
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
import { CAMPUSES, USER_STATUSES } from "@/lib/constants";
import type { CampusAdmin, CreateCampusAdminInput } from "@/types/eclearance";

interface SuperAdminAdminsPanelProps {
  initialAdmins: CampusAdmin[];
  onCreateAdmin: (data: CreateCampusAdminInput) => Promise<void>;
  basePath?: string;
  showTitle?: boolean;
}

const emptyForm: CreateCampusAdminInput = {
  adminId: "",
  password: "",
  firstName: "",
  lastName: "",
  campus: CAMPUSES[0].value,
};

/** Capitalize the first letter of each word, preserving the rest as typed. */
function capitalizeWords(value: string): string {
  return value.replace(/\b\w/g, (char) => char.toUpperCase());
}

/** Fixed prefix for every campus admin ID; the super admin types only the number. */
const ADMIN_ID_PREFIX = "CADMIN-";

export function SuperAdminAdminsPanel({
  initialAdmins,
  onCreateAdmin,
  basePath = "/super-admin/dashboard",
  showTitle = true,
}: SuperAdminAdminsPanelProps) {
  const router = useRouter();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [admins, setAdmins] = useState(initialAdmins);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState<CreateCampusAdminInput>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [page, setPage] = useState(1);

  const PAGE_SIZE = 5;
  const totalPages = Math.max(1, Math.ceil(admins.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedAdmins = admins.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  useEffect(() => {
    setAdmins(initialAdmins);
    setPage(1);
  }, [initialAdmins]);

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
    setFormData(emptyForm);
    setFormError(null);
    setShowPassword(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    startTransition(async () => {
      try {
        await onCreateAdmin(formData);
        closeModal();
        router.refresh();
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : "Failed to create campus admin."
        );
      }
    });
  };

  return (
    <>
      <Card className={showTitle ? "mt-8" : ""}>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            {showTitle ? (
              <CardTitle>Campus Admins</CardTitle>
            ) : (
              <CardTitle>Admins</CardTitle>
            )}
            <Button size="sm" onClick={() => setShowCreateModal(true)}>
              <Plus className="w-4 h-4" />
              Create Admin
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col lg:flex-row gap-4 mb-6">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, ID, or campus..."
                defaultValue={params.get("q") ?? ""}
                onChange={(e) => pushParams({ q: e.target.value || undefined })}
                className="pl-10"
              />
            </div>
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
            {admins.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No campus admins match your filters.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Admin ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Campus</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedAdmins.map((admin) => (
                    <TableRow key={admin.adminId}>
                      <TableCell className="font-mono">{admin.adminId}</TableCell>
                      <TableCell className="font-medium">
                        {admin.firstName} {admin.lastName}
                      </TableCell>
                      <TableCell>{admin.campus}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            admin.status === "Active" ? "active" : "inactive"
                          }
                        >
                          {admin.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}

            <Pagination
              page={currentPage}
              pageSize={PAGE_SIZE}
              totalItems={admins.length}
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
                <CardTitle>Create Campus Admin</CardTitle>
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
              <form onSubmit={handleSubmit} className="space-y-6">
                {formError && (
                  <p className="text-sm text-error text-center">{formError}</p>
                )}
                {/* <p className="text-sm text-muted-foreground">
                  Campus admins manage students and office staff for the campus
                  you assign below.
                </p> */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm mb-2">Admin ID *</label>
                    <div className="flex">
                      <span className="inline-flex items-center px-3 rounded-l border border-r-0 border-input bg-muted font-mono text-sm text-muted-foreground select-none">
                        {ADMIN_ID_PREFIX}
                      </span>
                      <Input
                        value={formData.adminId.startsWith(ADMIN_ID_PREFIX)
                          ? formData.adminId.slice(ADMIN_ID_PREFIX.length)
                          : formData.adminId}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "");
                          setFormData({
                            ...formData,
                            adminId: digits ? `${ADMIN_ID_PREFIX}${digits}` : "",
                          });
                        }}
                        inputMode="numeric"
                        placeholder="10002"
                        className="rounded-l-none font-mono"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm mb-2">Password *</label>
                    <div className="relative">
                      <Input
                        type={showPassword ? "text" : "password"}
                        value={formData.password}
                        onChange={(e) =>
                          setFormData({ ...formData, password: e.target.value })
                        }
                        required
                        minLength={8}
                        maxLength={20}
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        title={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      8–20 characters.
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm mb-2">First Name *</label>
                    <Input
                      value={formData.firstName}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          firstName: capitalizeWords(e.target.value),
                        })
                      }
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm mb-2">Last Name *</label>
                    <Input
                      value={formData.lastName}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          lastName: capitalizeWords(e.target.value),
                        })
                      }
                      required
                    />
                  </div>
                  <div className="md:col-span-2">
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
                    {isPending ? "Creating..." : "Create Admin"}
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
