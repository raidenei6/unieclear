import { getOfficeSubUserSession } from "@/lib/actions/office-sub-user-auth";
import { createExecutiveBoardMember, updateExecutiveBoardMember, deleteExecutiveBoardMember } from "@/lib/actions/executive-board-actions";
import { listExecutiveBoardDirect, listPositionsDirect } from "@/lib/supabase/queries";
import { ExecutiveBoardView } from "./_components/executive-board-view";

export default async function ExecutiveBoardPage() {
  const session = await getOfficeSubUserSession();

  if (!session) {
    return (
      <div className="p-6">
        <p className="text-muted-foreground">Session expired. Please log in again.</p>
      </div>
    );
  }

  const boardMembers = await listExecutiveBoardDirect(session.subUserId);
  const positions = await listPositionsDirect(session.campus);

  return (
    <ExecutiveBoardView
      initialMembers={boardMembers}
      positionOptions={positions}
      onCreateMember={createExecutiveBoardMember}
      onUpdateMember={updateExecutiveBoardMember}
      onDeleteMember={deleteExecutiveBoardMember}
    />
  );
}
