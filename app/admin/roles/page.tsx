import { requireAdmin } from "@/lib/middleware/auth";
import { listDesignationsDirect } from "@/lib/supabase/queries";
import { AdminRolesView } from "./_components/admin-roles-view";

export default async function AdminRolesPage() {
  await requireAdmin();

  const designations = await listDesignationsDirect();

  return <AdminRolesView initialDesignations={designations} />;
}
