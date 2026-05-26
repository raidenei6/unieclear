import { createUser } from "@/lib/actions/admin-user-actions";
import { getSession } from "@/lib/auth";
import { fetchInternalApi } from "@/lib/server-fetch";
import type { AdminUser } from "@/types/eclearance";
import { AdminUsersPageView } from "./_components/admin-users-page-view";

export default async function AdminUsersPage({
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

  const { data: users } = await fetchInternalApi<{ data: AdminUser[] }>(
    `/api/admin/users?${query}`,
    { cache: "no-store" }
  );

  return (
    <AdminUsersPageView
      initialUsers={users}
      onCreateUser={createUser}
      assignedCampus={assignedCampus}
    />
  );
}
