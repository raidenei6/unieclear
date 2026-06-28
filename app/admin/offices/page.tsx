import { getSession } from "@/lib/auth";
import { listOfficeStaffDirect, listOfficesDirect, listClearanceTypeTemplateDirect, getActiveClearanceDirect } from "@/lib/supabase/queries";
import { CAMPUS_ID_BY_NAME } from "@/lib/constants";
import type { AdminUser } from "@/types/eclearance";
import { AdminOfficesView } from "./_components/admin-offices-view";
import { AdminOfficesMasterPanel } from "@/components/shared/eclearance/admin-offices-master-panel";
import { AdminClearanceTemplatePanel } from "@/components/shared/eclearance/admin-clearance-template-panel";
import {
  createOffice,
  updateOffice,
  deleteOffice,
  deleteAllOffices,
  setClearanceTemplate,
} from "@/lib/actions/admin-office-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/shared/eclearance/Card";
import { Badge } from "@/components/shared/eclearance/Badge";

export default async function AdminOfficesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await getSession();
  const params = await searchParams;

  const campusId = CAMPUS_ID_BY_NAME[session!.campus];
  
  const [staff, offices, templates, activeClearance] = await Promise.all([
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
    Promise.all([
      listClearanceTypeTemplateDirect(session!.campus, "internal"),
      listClearanceTypeTemplateDirect(session!.campus, "graduating"),
      listClearanceTypeTemplateDirect(session!.campus, "non_graduating"),
    ]).then(([internal, graduating, nonGraduating]) => [
      ...internal.map((t, i) => ({ 
        id: i, 
        campusId: campusId || 1, 
        clearanceType: "internal" as const, 
        officeKey: t.officeKey, 
        titleOverride: t.title, 
        sortOrder: t.sortOrder 
      })),
      ...graduating.map((t, i) => ({ 
        id: i + 1000, 
        campusId: campusId || 1, 
        clearanceType: "graduating" as const, 
        officeKey: t.officeKey, 
        titleOverride: t.title, 
        sortOrder: t.sortOrder 
      })),
      ...nonGraduating.map((t, i) => ({ 
        id: i + 2000, 
        campusId: campusId || 1, 
        clearanceType: "non_graduating" as const, 
        officeKey: t.officeKey, 
        titleOverride: t.title, 
        sortOrder: t.sortOrder 
      })),
    ]),
    getActiveClearanceDirect(session!.campus),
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

      {activeClearance && (
        <Card>
          <CardHeader>
            <CardTitle>Current Active Clearance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="active" className="text-xs font-bold">ACTIVE</Badge>
                  <span className="text-sm font-semibold text-[#271900]">
                    {activeClearance.clearance_type.replace('_', ' ').toUpperCase()}
                  </span>
                </div>
                <div className="text-sm text-[#4a4452]">
                  School Year: <span className="font-medium">{activeClearance.school_year}</span>
                </div>
                <div className="text-sm text-[#4a4452]">
                  Semester: <span className="font-medium">{activeClearance.semester}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AdminOfficesMasterPanel
          initialOffices={offices}
          onCreate={createOffice}
          onUpdate={updateOffice}
          onDelete={deleteOffice}
          onDeleteAll={deleteAllOffices}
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
