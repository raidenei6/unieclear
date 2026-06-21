import { getSession } from "@/lib/auth";
import { requireOffice } from "@/lib/middleware/auth";
import { getOfficeLabel } from "@/lib/constants";
import {
  createOfficeRequirement,
  updateOfficeRequirement,
  deleteOfficeRequirement,
} from "@/lib/actions/office-requirement-actions";
import { listOfficeRequirementsDirect } from "@/lib/supabase/queries";
import { OfficeRequirementsView } from "./_components/office-requirements-view";

export default async function OfficeRequirementsPage() {
  await requireOffice();
  const session = await getSession();

  const requirements = await listOfficeRequirementsDirect(
    session?.campus ?? "",
    session?.office ?? ""
  );

  return (
    <OfficeRequirementsView
      officeName={getOfficeLabel(session?.office)}
      requirements={requirements}
      onCreateRequirement={createOfficeRequirement}
      onUpdateRequirement={updateOfficeRequirement}
      onDeleteRequirement={deleteOfficeRequirement}
    />
  );
}
