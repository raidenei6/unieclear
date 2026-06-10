import { redirect } from "next/navigation";
import { createCampusAdminAccount } from "@/lib/actions/super-admin-actions";
import { getSession } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { listCampusAdminsDirect } from "@/lib/supabase/queries";
import { SuperAdminAdminsView } from "./_components/super-admin-admins-view";

export default async function SuperAdminAdminsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await getSession();
  if (!session || session.role !== ROLES.SUPER_ADMIN) {
    redirect("/super-admin");
  }

  const params = await searchParams;
  const admins = await listCampusAdminsDirect({
    q: params.q ?? undefined,
    campus: params.campus ?? undefined,
    status: params.status ?? undefined,
  });

  return (
    <SuperAdminAdminsView
      initialAdmins={admins}
      onCreateAdmin={createCampusAdminAccount}
    />
  );
}
