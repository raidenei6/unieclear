import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { StudentRegisterForm } from "./_components/student-register-form";

export default async function StudentRegisterPage() {
  const session = await getSession();
  if (session) {
    redirect("/student/dashboard");
  }

  return <StudentRegisterForm />;
}
