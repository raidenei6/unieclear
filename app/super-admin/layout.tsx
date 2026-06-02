import { createRoleLayout } from "@/lib/role-layout";
import { ROLES } from "@/lib/constants";
import { getSession } from "@/lib/auth";

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  
  // Don't apply auth check to the root page
  // This allows the login page to work
  if (session && session.role === ROLES.SUPER_ADMIN) {
    const RoleLayout = createRoleLayout(ROLES.SUPER_ADMIN);
    return <RoleLayout>{children}</RoleLayout>;
  }

  // If not authenticated or not super-admin, just render children without layout
  return <>{children}</>;
}
