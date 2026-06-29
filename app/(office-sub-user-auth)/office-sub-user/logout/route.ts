import { logoutOfficeSubUser } from "@/lib/actions/office-sub-user-auth";
import { redirect } from "next/navigation";

export async function POST() {
  await logoutOfficeSubUser();
  redirect("/office-sub-user/login");
}
