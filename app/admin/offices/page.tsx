import { getSession } from "@/lib/auth";
import { listOfficeStaffDirect } from "@/lib/supabase/queries";
import type { AdminUser } from "@/types/eclearance";
import { AdminOfficesView } from "./_components/admin-offices-view";

export default async function AdminOfficesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await getSession();
  const params = await searchParams;

  const staff = await listOfficeStaffDirect(
    {
      q: params.q ?? undefined,
      campus: params.campus ?? undefined,
      status: params.status ?? undefined,
      office: params.office ?? undefined,
    },
    session!.campus
  );

  return (
    <AdminOfficesView
      initialStaff={staff}
      assignedCampus={session!.campus}
    />
  );
}
