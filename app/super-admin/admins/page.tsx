import { createCampusAdminAccount } from "@/lib/actions/super-admin-actions";
import { fetchInternalApi } from "@/lib/server-fetch";
import type { CampusAdmin } from "@/types/eclearance";
import { SuperAdminAdminsView } from "./_components/super-admin-admins-view";

export default async function SuperAdminAdminsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.campus) query.set("campus", params.campus);
  if (params.status) query.set("status", params.status);

  const queryString = query.size ? `?${query}` : "";

  const { data: admins } = await fetchInternalApi<{ data: CampusAdmin[] }>(
    `/api/super-admin/admins${queryString}`,
    { cache: "no-store" }
  );

  return (
    <SuperAdminAdminsView
      initialAdmins={admins}
      onCreateAdmin={createCampusAdminAccount}
    />
  );
}
