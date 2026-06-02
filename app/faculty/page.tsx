import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/constants";
import { FacultyLoginForm } from "./_components/faculty-login-form";

export default async function FacultyLoginPage() {
  const session = await getSession();
  if (session) {
    redirect(ROLE_HOME[session.role]);
  }

  return <FacultyLoginForm />;
}
