import { createUser } from "@/lib/actions/admin-user-actions";
import { getSession } from "@/lib/auth";
import { fetchInternalApi } from "@/lib/server-fetch";
import type { AdminDashboardStats, AdminUser } from "@/types/eclearance";
import { AdminDashboardView } from "./_components/admin-dashboard-view";

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await getSession();
  const assignedCampus = session!.campus;
  const params = await searchParams;
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.role) query.set("role", params.role);
  if (params.campus) query.set("campus", params.campus);
  if (params.status) query.set("status", params.status);

  const queryString = query.size ? `?${query}` : "";

  const [statsRes, usersRes] = await Promise.all([
    fetchInternalApi<{ data: AdminDashboardStats }>("/api/admin/dashboard", {
      cache: "no-store",
    }),
    fetchInternalApi<{ data: AdminUser[] }>(
      `/api/admin/users${queryString}`,
      { cache: "no-store" }
    ),
  ]);

  return (
    <AdminDashboardView
      stats={statsRes.data}
      initialUsers={usersRes.data}
      onCreateUser={createUser}
      assignedCampus={assignedCampus}
    />
  );
}
