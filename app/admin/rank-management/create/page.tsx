import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AdminRankCreateView } from "./_components/admin-rank-create-view";

export default async function RankCreatePage() {
  const session = await getSession();
  
  if (!session || session.role !== "admin") {
    redirect("/admin/dashboard");
  }

  return <AdminRankCreateView assignedCampus={session!.campus} />;
}
