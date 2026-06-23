import { createRoleLayout } from "@/lib/role-layout";
import { ROLES } from "@/lib/constants";
import { redirect } from "next/navigation";
import { getSession, hasRole } from "@/lib/auth";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  
  // The /admin index renders the unified StaffLoginForm (public); authenticated
  // admin pages get the role shell. Don't guard the login page itself.

  if (session && hasRole(session, ROLES.ADMIN)) {
    const RoleLayout = createRoleLayout(ROLES.ADMIN);
    return <RoleLayout>{children}</RoleLayout>;
  }

  // If not authenticated or not admin, just render children without layout
  // This allows the login page to work
  return <>{children}</>;
}
