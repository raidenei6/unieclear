import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { CAMPUS_ID_BY_NAME } from "@/lib/constants";

/** Resolve dean scope from the authenticated account, never a client-selected college. */
export async function getDeanCollegeId(campusId: number): Promise<number> {
  const session = await getSession();
  const supabase = createAdminClient();
  if (!supabase || session?.office !== "dean" || CAMPUS_ID_BY_NAME[session.campus] !== campusId) {
    throw new Error("Your dean account is missing a campus or college assignment.");
  }

  let query = supabase.from("users").select("college_id")
    .eq("campus_id", campusId).eq("office", "dean").eq("is_active", true);
  query = /^\d+$/.test(session.userId)
    ? query.eq("ismis_id", session.userId)
    : query.eq("auth_user_id", session.uid);
  const { data, error } = await query.single();
  if (error || data?.college_id == null) {
    throw new Error("Your dean account has no assigned college. Contact your administrator.");
  }
  return data.college_id;
}
