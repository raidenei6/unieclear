"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Save, Search, X } from "lucide-react";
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

  useEffect(() => {
    setAdmins(initialAdmins);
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
                  {admins.map((admin) => (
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
                <p className="text-sm text-muted-foreground">
                  Campus admins manage students and office staff for the campus
                  you assign below.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm mb-2">Admin ID *</label>
                    <Input
                      value={formData.adminId}
                      onChange={(e) =>
                        setFormData({ ...formData, adminId: e.target.value })
                      }
                      placeholder="e.g., CADMIN-10002"
                      required
                    />
                  </div>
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
                  <div>
                    <label className="block text-sm mb-2">First Name *</label>
                    <Input
                      value={formData.firstName}
                      onChange={(e) =>
                        setFormData({ ...formData, firstName: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm mb-2">Last Name *</label>
                    <Input
                      value={formData.lastName}
                      onChange={(e) =>
                        setFormData({ ...formData, lastName: e.target.value })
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
