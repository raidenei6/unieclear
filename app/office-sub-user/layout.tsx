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
      clearances={undefined}
      currentClearanceId={undefined}
      availablePeriods={undefined}
    >
      {children}
    </RoleShell>
  );
}
