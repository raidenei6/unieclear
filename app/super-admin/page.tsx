import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/constants";
import { SuperAdminLoginForm } from "./_components/super-admin-login-form";

export default async function SuperAdminLoginPage() {
  const session = await getSession();
  if (session) {
    redirect(ROLE_HOME[session.role]);
  }

  return <SuperAdminLoginForm />;
}
