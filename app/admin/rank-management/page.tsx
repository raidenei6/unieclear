import { getSession, hasRole } from "@/lib/auth";
import { listRanksDirect } from "@/lib/supabase/queries";
import { AdminRankManagementView } from "./_components/admin-rank-management-view";
import {
  createRank,
  updateRank,
  deleteRank,
} from "@/lib/actions/admin-rank-actions";

export default async function RankManagementPage() {
  const session = await getSession();
  
  if (!session || !hasRole(session, "admin")) {
    return null;
  }

  const ranks = await listRanksDirect(session!.campus);

  return (
    <AdminRankManagementView
      initialRanks={ranks}
      assignedCampus={session!.campus}
      onCreate={createRank}
      onUpdate={updateRank}
      onDelete={deleteRank}
    />
  );
}
