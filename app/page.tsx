import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/constants";
import { StaffLoginForm } from "@/components/shared/eclearance/staff-login-form";

export default async function Home() {
  const session = await getSession();
  if (session) {
    redirect(ROLE_HOME[session.role]);
  }
  // Unified staff login (office, registrar, admin) is the base URL of the app.
  return <StaffLoginForm />;
}
