import { requireSession, ROLES } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function CountersignerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();
  
  // Countersigners are office staff who have been assigned as countersigners
  // Check if user is office staff or has been assigned as a countersigner
  const isOfficeStaff = session.roles.includes(ROLES.OFFICE);
  
  // Check if user is assigned as countersigner in office_countersigners table
  let isAssignedCountersigner = false;
  const supabase = createAdminClient();
  if (supabase) {
    // Get ismisId from users table using auth_user_id (session.uid)
    const { data: userData } = await supabase
      .from("users")
      .select("ismis_id")
      .eq("auth_user_id", session.uid)
      .maybeSingle();
    
    if (userData?.ismis_id) {
      const { data: countersignerAssignments } = await supabase
        .from("office_countersigners")
        .select("id")
        .eq("staff_ismis_id", userData.ismis_id)
        .limit(1);
      
      isAssignedCountersigner = (countersignerAssignments?.length ?? 0) > 0;
    }
  }
  
  if (!isOfficeStaff && !isAssignedCountersigner) {
    throw new Error("Forbidden: Countersigner access required");
  }

  return <>{children}</>;
}
