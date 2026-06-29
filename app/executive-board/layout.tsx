import { redirect } from "next/navigation";
import { RoleShell } from "@/components/shared/eclearance/role-shell";
import { getExecutiveBoardSession } from "@/lib/actions/executive-board-auth";
import { logoutExecutiveBoard } from "@/lib/actions/executive-board-auth";
import { ROLES } from "@/lib/constants";

export default async function ExecutiveBoardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getExecutiveBoardSession();
  
  if (!session) {
    redirect("/executive-board-login");
  }

  return (
    <RoleShell
      role={ROLES.EXECUTIVE_BOARD}
      userName={session.name}
      campus={session.organization}
      designation={session.position}
      onSignOut={logoutExecutiveBoard}
      clearances={undefined}
      currentClearanceId={undefined}
      availablePeriods={undefined}
    >
      {children}
    </RoleShell>
  );
}
