import { createCampusAdminAccount } from "@/lib/actions/super-admin-actions";
import {
  getSuperAdminDashboardStatsDirect,
  listCampusAdminsDirect,
} from "@/lib/supabase/queries";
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

  const [stats, admins] = await Promise.all([
    getSuperAdminDashboardStatsDirect(),
    listCampusAdminsDirect({
      q: params.q ?? undefined,
      campus: params.campus ?? undefined,
      status: params.status ?? undefined,
    }),
  ]);

  return (
    <SuperAdminDashboardView
      stats={stats as SuperAdminDashboardStats}
      initialAdmins={admins}
      onCreateAdmin={createCampusAdminAccount}
    />
  );
}
