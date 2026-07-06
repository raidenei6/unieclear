import { getSession } from "@/lib/auth";
import {
  deleteClearanceCycle,
  listClearanceStudents,
  setClearanceCycleStatus,
  deactivateAllClearances,
} from "@/lib/actions/registrar-clearance-actions";
import { listClearancesByCampusDirect } from "@/lib/supabase/queries";
import { ClearanceManagementView } from "./_components/clearance-management-view";
import { Suspense } from "react";

export default async function ClearanceManagementPage() {
  const session = await getSession();
  const campus = session?.campus ?? "";
  const clearances = campus ? await listClearancesByCampusDirect(campus) : [];

  return (
    <Suspense fallback={
      <div className="fixed inset-0 bg-white flex items-center justify-center z-[9999]">
        <div className="relative">
          <div className="absolute inset-0 w-24 h-24 border-4 border-[#4b1d8f] rounded-full animate-spin"></div>
          <img
            src="https://bisu.edu.ph/wp-content/themes/gwt-wordpress-gwt-wordpress-26.0.0/images/bisu-logo2.png"
            alt="BISU Logo"
            className="relative w-24 h-24 object-contain animate-spin"
            style={{ animationDirection: "reverse" }}
          />
        </div>
      </div>
    }>
      <ClearanceManagementView
        initialClearances={clearances}
        assignedCampus={campus}
        userName={session?.name}
        onSetClearanceStatus={setClearanceCycleStatus}
        onDeleteClearance={deleteClearanceCycle}
        onListStudents={listClearanceStudents}
        onDeactivateAllClearances={deactivateAllClearances}
      />
    </Suspense>
  );
}
