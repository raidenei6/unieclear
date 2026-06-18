import { getSession } from "@/lib/auth";
import { listOfficeStaffDirect, listOfficesDirect, listClearanceTypeTemplateDirect } from "@/lib/supabase/queries";
import type { AdminUser } from "@/types/eclearance";
import { AdminOfficesView } from "./_components/admin-offices-view";
import { AdminOfficesMasterPanel } from "@/components/shared/eclearance/admin-offices-master-panel";
import { AdminClearanceTemplatePanel } from "@/components/shared/eclearance/admin-clearance-template-panel";
import {
  createOffice,
  updateOffice,
  deleteOffice,
  setClearanceTemplate,
} from "@/lib/actions/admin-office-actions";

export default async function AdminOfficesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await getSession();
  const params = await searchParams;

  const [staff, offices, templates] = await Promise.all([
    listOfficeStaffDirect(
      {
        q: params.q ?? undefined,
        campus: params.campus ?? undefined,
        status: params.status ?? undefined,
        office: params.office ?? undefined,
      },
      session!.campus
    ),
    listOfficesDirect(session!.campus),
    listClearanceTypeTemplateDirect(session!.campus),
  ]);

  const officeOptions = offices.map((o) => ({
    value: o.officeKey,
    label: o.title,
  }));

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="font-heading text-2xl font-semibold mb-2">Offices</h1>
        <p className="text-muted-foreground">
          Manage office staff, master offices, and clearance templates at {session!.campus}
        </p>
      </div>

      <AdminOfficesView
        initialStaff={staff}
        assignedCampus={session!.campus}
        officeOptions={officeOptions}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AdminOfficesMasterPanel
          initialOffices={offices}
          onCreate={createOffice}
          onUpdate={updateOffice}
          onDelete={deleteOffice}
        />
        <AdminClearanceTemplatePanel
          initialTemplates={templates}
          offices={offices}
          onUpdate={setClearanceTemplate}
        />
      </div>
    </div>
  );
}
