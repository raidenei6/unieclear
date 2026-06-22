"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2, Edit2, Save, X } from "lucide-react";
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import { Breadcrumb } from "@/components/shared/eclearance/Breadcrumb";

interface Role {
  role_id: number;
  role_key: string;
  display_name: string;
  description: string | null;
  is_active: boolean;
}

interface AdminRolesViewProps {
  initialRoles: Role[];
}

export function AdminRolesView({
  initialRoles,
}: AdminRolesViewProps) {
  const [roles, setRoles] = useState<Role[]>(initialRoles);
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [newRoleKey, setNewRoleKey] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [editRoleKey, setEditRoleKey] = useState("");
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    if (!newRoleKey.trim()) {
      setError("Role key is required");
      return;
    }
    if (!newDisplayName.trim()) {
      setError("Display name is required");
      return;
    }

    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch("/api/admin/roles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            role_key: newRoleKey,
            display_name: newDisplayName,
            description: newDescription,
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.message || "Failed to create role");
        }

        const data = await response.json();
        setRoles([...roles, data.role]);
        setNewRoleKey("");
        setNewDisplayName("");
        setNewDescription("");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to create role");
      }
    });
  };

  const handleUpdate = async (id: number) => {
    if (!editRoleKey.trim()) {
      setError("Role key is required");
      return;
    }
    if (!editDisplayName.trim()) {
      setError("Display name is required");
      return;
    }

    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch(`/api/admin/roles/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            role_key: editRoleKey,
            display_name: editDisplayName,
            description: editDescription,
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.message || "Failed to update role");
        }

        const data = await response.json();
        setRoles(
          roles.map((r) => (r.role_id === id ? data.role : r))
        );
        setEditingId(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to update role");
      }
    });
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this role?")) {
      return;
    }

    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch(`/api/admin/roles/${id}`, {
          method: "DELETE",
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.message || "Failed to delete role");
        }

        setRoles(roles.filter((r) => r.role_id !== id));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to delete role");
      }
    });
  };

  const startEdit = (role: Role) => {
    setEditingId(role.role_id);
    setEditRoleKey(role.role_key);
    setEditDisplayName(role.display_name);
    setEditDescription(role.description || "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditRoleKey("");
    setEditDisplayName("");
    setEditDescription("");
  };

  return (
    <div className="p-8">
      <Breadcrumb
        items={[
          { label: "Admin", href: "/admin/dashboard" },
          { label: "User Roles" },
        ]}
      />
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-[#271900]">User Roles</h1>
        <p className="text-[#4a4452] mt-2">
          Manage user roles that can be assigned when creating users
        </p>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Add New Role</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <label className="block text-sm font-medium text-[#4a4452] mb-2">
                Role Key
              </label>
              <Input
                placeholder="e.g., office, registrar, sds_admin"
                value={newRoleKey}
                onChange={(e) => setNewRoleKey(e.target.value)}
              />
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-[#4a4452] mb-2">
                Display Name
              </label>
              <Input
                placeholder="e.g., Office Staff, Registrar, SDS Admin"
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
              />
            </div>
            <div className="flex-2">
              <label className="block text-sm font-medium text-[#4a4452] mb-2">
                Description (optional)
              </label>
              <Input
                placeholder="Description of this role"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
              />
            </div>
            <Button onClick={handleCreate} disabled={isPending}>
              <Plus className="w-4 h-4 mr-2" />
              Add Role
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="mb-6 p-4 bg-error/10 border border-error rounded-lg">
          <p className="text-sm text-error">{error}</p>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Existing Roles</CardTitle>
        </CardHeader>
        <CardContent>
          {roles.length === 0 ? (
            <p className="text-center text-[#4a4452] py-8">
              No roles yet. Add one above to get started.
            </p>
          ) : (
            <div className="space-y-3">
              {roles.map((role) => (
                <div
                  key={role.role_id}
                  className="flex items-center gap-4 p-4 border border-[#e5e1ee] rounded-lg"
                >
                  {editingId === role.role_id ? (
                    <>
                      <div className="flex-1">
                        <Input
                          value={editRoleKey}
                          onChange={(e) => setEditRoleKey(e.target.value)}
                          placeholder="Role key"
                        />
                      </div>
                      <div className="flex-1">
                        <Input
                          value={editDisplayName}
                          onChange={(e) => setEditDisplayName(e.target.value)}
                          placeholder="Display name"
                        />
                      </div>
                      <div className="flex-2">
                        <Input
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          placeholder="Description"
                        />
                      </div>
                      <Button
                        size="sm"
                        onClick={() => handleUpdate(role.role_id)}
                        disabled={isPending}
                      >
                        <Save className="w-4 h-4" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={cancelEdit}>
                        <X className="w-4 h-4" />
                      </Button>
                    </>
                  ) : (
                    <>
                      <div className="flex-1">
                        <p className="font-semibold text-[#271900]">
                          {role.display_name}
                        </p>
                        <p className="text-sm text-[#4a4452]">
                          {role.role_key}
                        </p>
                        {role.description && (
                          <p className="text-sm text-[#4a4452]">
                            {role.description}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => startEdit(role)}
                          disabled={isPending}
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDelete(role.role_id)}
                          disabled={isPending}
                        >
                          <Trash2 className="w-4 h-4 text-error" />
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
