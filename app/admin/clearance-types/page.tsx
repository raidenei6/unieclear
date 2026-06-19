import { requireAdmin } from "@/lib/middleware/auth";
import { listClearanceTypesDirect } from "@/lib/supabase/queries";
import { AdminClearanceTypesView } from "./_components/admin-clearance-types-view";

export default async function AdminClearanceTypesPage() {
  await requireAdmin();

  const clearanceTypes = await listClearanceTypesDirect();

  return <AdminClearanceTypesView initialClearanceTypes={clearanceTypes} />;
}
