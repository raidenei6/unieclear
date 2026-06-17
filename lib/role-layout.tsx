import { redirect } from "next/navigation";
import { RoleShell } from "@/components/shared/eclearance/role-shell";
import { getSession } from "@/lib/auth";
import { signOut } from "@/lib/actions/auth-actions";
import { ROLES, type Role } from "@/lib/constants";

export function createRoleLayout(role: Role) {
  return async function RoleLayout({
    children,
  }: {
    children: React.ReactNode;
  }) {
    const session = await getSession();
    // Students sign in via their own page; everyone else uses the faculty base URL.
    if (!session) redirect(role === ROLES.STUDENT ? "/student/login" : "/");
    if (session.role !== role) redirect("/unauthorized");

    return (
      <RoleShell
        role={role}
        userName={session.name ?? session.userId}
        campus={session.campus}
        onSignOut={signOut}
      >
        {children}
      </RoleShell>
    );
  };
}
