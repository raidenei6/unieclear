import { createRoleLayout } from "@/lib/role-layout";
import { ROLES } from "@/lib/constants";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  
  // Check if this is the login page by examining the children
  // The login page renders AdminLoginForm, other pages render dashboard content
  // We'll use a simpler approach: don't apply auth check to the root page
  // Instead, we'll move the auth check to individual pages
  
  if (session && session.role === ROLES.ADMIN) {
    const RoleLayout = createRoleLayout(ROLES.ADMIN);
    return <RoleLayout>{children}</RoleLayout>;
  }

  // If not authenticated or not admin, just render children without layout
  // This allows the login page to work
  return <>{children}</>;
}
