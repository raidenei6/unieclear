import { getSession, hasRole } from "@/lib/auth";
import { listCollegesDirect } from "@/lib/supabase/queries";
import { AdminCollegeManagementView } from "./_components/admin-college-management-view";
import {
  createCollege,
  updateCollege,
  deleteCollege,
} from "@/lib/actions/admin-college-actions";

export default async function CollegeManagementPage() {
  const session = await getSession();
  
  if (!session || !hasRole(session, "admin")) {
    return null;
  }

  const colleges = await listCollegesDirect(session!.campus);

  return (
    <AdminCollegeManagementView
      initialColleges={colleges}
      assignedCampus={session!.campus}
      onCreate={createCollege}
      onUpdate={updateCollege}
      onDelete={deleteCollege}
    />
  );
}
