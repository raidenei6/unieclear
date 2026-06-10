import { RoleShell } from "@/components/shared/eclearance/role-shell";
import { getSession } from "@/lib/auth";
import { signOut } from "@/lib/actions/auth-actions";

export default async function MagicDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  
  // This layout is for magic link authenticated users, so we allow access if session exists
  if (!session) {
    // If no session, the page itself will handle the redirect
    return <>{children}</>;
  }

  return (
    <RoleShell
      role="student"
      userName={session.name ?? session.userId}
      campus={session.campus}
      onSignOut={signOut}
    >
      {children}
    </RoleShell>
  );
}
