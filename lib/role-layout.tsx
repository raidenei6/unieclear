import { redirect } from "next/navigation";
import { RoleShell } from "@/components/shared/eclearance/role-shell";
import { getSession, hasRole } from "@/lib/auth";
import { signOut } from "@/lib/actions/auth-actions";
import { ROLES, type Role } from "@/lib/constants";
import { getStudentClearanceDirect, listOfficeClearancesDirect, listRosterPeriodsByCampusDirect } from "@/lib/supabase/queries";
import { createAdminClient } from "@/lib/supabase/admin";

export function createRoleLayout(role: Role) {
  return async function RoleLayout({
    children,
  }: {
    children: React.ReactNode;
  }) {
    const session = await getSession();
    // Students sign in via their own page; everyone else uses the faculty base URL.
    if (!session) redirect(role === ROLES.STUDENT ? "/student/login" : "/");
    // Multi-role users can enter any shell for a role they hold, not only their
    // primary/landing role.
    if (!hasRole(session, role)) redirect("/unauthorized");

    // Fetch clearance history for students and offices
    let clearances: Array<{ clearanceId: number; schoolYear: string; semester: string; clearanceType: string }> | undefined;
    let currentClearanceId: number | undefined;
    let availablePeriods: Array<{ id: number; schoolYear: string; semester: string }> | undefined;
    let isCountersigner = false;

    if (role === ROLES.STUDENT && session?.uid && session?.campus) {
      try {
        const data = await getStudentClearanceDirect(session.uid, session.campus);
        clearances = data.allClearances;
        // Get current clearance ID from the first clearance in the list
        currentClearanceId = clearances && clearances.length > 0 ? clearances[0].clearanceId : undefined;
      } catch (error) {
        // If fetching fails, just continue without clearance data
       console.warn("Failed to fetch student clearance data:", error);
      }
    } else if (role === ROLES.OFFICE && session?.campus && session?.office) {
      try {
        const officeClearances = await listOfficeClearancesDirect(session.campus, session.office);
        clearances = officeClearances;
        // Get current clearance ID from the first clearance in the list
        currentClearanceId = clearances && clearances.length > 0 ? clearances[0].clearanceId : undefined;

        // Check if user is assigned as a countersigner
        const supabase = createAdminClient();
        if (supabase) {
          const { data: userData } = await supabase
            .from("users")
            .select("ismis_id")
            .eq("auth_user_id", session.uid)
            .maybeSingle();

          if (userData?.ismis_id) {
            const { data: countersignerAssignments } = await supabase
              .from("office_countersigners")
              .select("id")
              .eq("staff_ismis_id", userData.ismis_id)
              .limit(1);
            isCountersigner = (countersignerAssignments?.length ?? 0) > 0;
          }
        }
      } catch (error) {
        // If fetching fails, just continue without clearance data
       console.warn("Failed to fetch office clearance data:", error);
      }
    } else if (role === ROLES.REGISTRAR && session?.campus) {
      try {
        availablePeriods = await listRosterPeriodsByCampusDirect(session.campus);
      } catch (error) {
        console.warn("Failed to fetch roster periods for registrar:", error);
      }
    }

    return (
      <RoleShell
        role={role}
        userName={session.name ?? session.userId}
        campus={session.campus}
        designation={session.designation}
        onSignOut={signOut}
        clearances={clearances}
        currentClearanceId={currentClearanceId}
        availablePeriods={availablePeriods}
        isCountersigner={isCountersigner}
      >
        {children}
      </RoleShell>
    );
  };
}
