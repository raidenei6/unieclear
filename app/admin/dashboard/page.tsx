import { redirect } from "next/navigation";
import { createUser } from "@/lib/actions/admin-user-actions";
import { getSession } from "@/lib/auth";
import {
  getAdminDashboardStats,
  listAdminUsers,
} from "@/lib/data/admin-users";
import type { AdminDashboardStats, AdminUser } from "@/types/eclearance";
import { AdminDashboardView } from "./_components/admin-dashboard-view";

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/admin");
  }
  const assignedCampus = session.campus;
  const params = await searchParams;

  const [stats, users] = await Promise.all([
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
  ]);

  return (
    <AdminDashboardView
      stats={stats}
      initialUsers={users}
      onCreateUser={createUser}
      assignedCampus={assignedCampus}
    />
  );
}
