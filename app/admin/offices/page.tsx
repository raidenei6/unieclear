import { getSession } from "@/lib/auth";
import { fetchInternalApi } from "@/lib/server-fetch";
import type { AdminUser } from "@/types/eclearance";
import { AdminOfficesView } from "./_components/admin-offices-view";

export default async function AdminOfficesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.campus) query.set("campus", params.campus);
  if (params.status) query.set("status", params.status);
  if (params.office) query.set("office", params.office);

  const { data: staff } = await fetchInternalApi<{ data: AdminUser[] }>(
    `/api/admin/offices?${query}`,
    { cache: "no-store" }
  );

  const session = await getSession();

  return (
    <AdminOfficesView
      initialStaff={staff}
      assignedCampus={session!.campus}
    />
  );
}
