import { createUser, deleteUser } from "@/lib/actions/admin-user-actions";
import { getSession } from "@/lib/auth";
import { listAdminUsersDirect } from "@/lib/supabase/queries";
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

  const users = await listAdminUsersDirect(
    {
      q: params.q ?? undefined,
      role: params.role ?? undefined,
      campus: params.campus ?? undefined,
      status: params.status ?? undefined,
    },
    assignedCampus
  );

  return (
    <AdminUsersPageView
      initialUsers={users}
      onCreateUser={createUser}
      onDeleteUser={deleteUser}
      assignedCampus={assignedCampus}
    />
  );
}
