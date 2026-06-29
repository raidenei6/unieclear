import { redirect } from "next/navigation";
import { RoleShell } from "@/components/shared/eclearance/role-shell";
import { getOfficeSubUserSession } from "@/lib/actions/office-sub-user-auth";
import { logoutOfficeSubUser } from "@/lib/actions/office-sub-user-auth";
import { ROLES } from "@/lib/constants";

export default async function OfficeSubUserLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getOfficeSubUserSession();
  
  if (!session) {
    redirect("/office-sub-user/login");
  }

  return (
    <RoleShell
      role={ROLES.OFFICE_SUB_USER}
      userName={session.name}
      campus={session.campus}
      designation={session.designation || "Office Sub-User"}
      organization={session.organization}
      onSignOut={logoutOfficeSubUser}
      clearances={undefined}
      currentClearanceId={undefined}
      availablePeriods={undefined}
    >
      {children}
    </RoleShell>
  );
}
