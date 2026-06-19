import { requireAdmin } from "@/lib/middleware/auth";
import { listRolesDirect } from "@/lib/supabase/queries";
import { AdminRolesView } from "./_components/admin-roles-view";

export default async function AdminRolesPage() {
  await requireAdmin();

  const roles = await listRolesDirect();

  return <AdminRolesView initialRoles={roles} />;
}
