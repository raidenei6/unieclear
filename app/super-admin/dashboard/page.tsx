import { createCampusAdminAccount } from "@/lib/actions/super-admin-actions";
import { fetchInternalApi } from "@/lib/server-fetch";
import type {
  CampusAdmin,
  SuperAdminDashboardStats,
} from "@/types/eclearance";
import { SuperAdminDashboardView } from "./_components/super-admin-dashboard-view";

export default async function SuperAdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.campus) query.set("campus", params.campus);
  if (params.status) query.set("status", params.status);

  const queryString = query.size ? `?${query}` : "";

  const [statsRes, adminsRes] = await Promise.all([
    fetchInternalApi<{ data: SuperAdminDashboardStats }>(
      "/api/super-admin/dashboard",
      { cache: "no-store" }
    ),
    fetchInternalApi<{ data: CampusAdmin[] }>(
      `/api/super-admin/admins${queryString}`,
      { cache: "no-store" }
    ),
  ]);

  return (
    <SuperAdminDashboardView
      stats={statsRes.data}
      initialAdmins={adminsRes.data}
      onCreateAdmin={createCampusAdminAccount}
    />
  );
}
