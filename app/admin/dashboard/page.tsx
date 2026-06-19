import { redirect } from "next/navigation";
import { createUser } from "@/lib/actions/admin-user-actions";
import { getSession } from "@/lib/auth";
import {
  getAdminDashboardStats,
  listAdminUsers,
} from "@/lib/data/admin-users";
import { listOfficesDirect } from "@/lib/supabase/queries";
import type { AdminDashboardStats, AdminUser } from "@/types/eclearance";
import { AdminDashboardView } from "./_components/admin-dashboard-view";
import { unstable_noStore } from "next/cache";

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  unstable_noStore();
  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  const assignedCampus = session.campus;
  const params = await searchParams;

  const [stats, users, offices] = await Promise.all([
    getAdminDashboardStats(assignedCampus),
    listAdminUsers(
      {
        q: params.q ?? undefined,
        role: params.role ?? undefined,
        campus: params.campus ?? undefined,
        status: params.status ?? undefined,
      },
      assignedCampus
    ),
    listOfficesDirect(assignedCampus),
  ]);

  const officeOptions = offices
    .filter((o) => o.isActive)
    .map((o) => ({ value: o.officeKey, label: o.title }));

  return (
    <AdminDashboardView
      stats={stats}
      initialUsers={users}
      onCreateUser={createUser}
      assignedCampus={assignedCampus}
      officeOptions={officeOptions}
    />
  );
}
