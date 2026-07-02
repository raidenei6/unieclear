import { redirect } from "next/navigation";
import { RoleShell } from "@/components/shared/eclearance/role-shell";
import { getOfficeSubUserSession } from "@/lib/actions/office-sub-user-auth";
import { logoutOfficeSubUser } from "@/lib/actions/office-sub-user-auth";
import { ROLES } from "@/lib/constants";
import { listOfficeClearancesDirect } from "@/lib/supabase/queries";

export default async function OfficeSubUserLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getOfficeSubUserSession();

  if (!session) {
    redirect("/signatory");
  }

  // Fetch clearance data for office sub-users
  let clearances: Array<{ clearanceId: number; schoolYear: string; semester: string; clearanceType: string }> | undefined;
  let currentClearanceId: number | undefined;

  try {
    const officeClearances = await listOfficeClearancesDirect(session.campus, session.office);
    clearances = officeClearances;
    currentClearanceId = clearances && clearances.length > 0 ? clearances[0].clearanceId : undefined;
  } catch (error) {
    console.warn("Failed to fetch office clearance data for sub-user:", error);
  }

  // Format office key to be more readable
  const formatOfficeName = (office: string) => {
    if (!office) return "Office Sub-User";
    return office
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  // Format designation to include position for student government
  const formatDesignation = () => {
    const officeName = formatOfficeName(session.office);
    const designationParts = [];
    
    if (session.designation) {
      designationParts.push(session.designation);
    }
    
    if (session.position) {
      designationParts.push(session.position);
    }
    
    designationParts.push(officeName);
    
    return designationParts.join(' · ');
  };

  return (
    <RoleShell
      role={ROLES.OFFICE_SUB_USER}
      userName={session.name}
      campus={session.campus}
      designation={formatDesignation()}
      organization={session.organization}
      onSignOut={logoutOfficeSubUser}
      clearances={clearances}
      currentClearanceId={currentClearanceId}
      availablePeriods={undefined}
    >
      {children}
    </RoleShell>
  );
}
