"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { updateOfficeEvaluation } from "@/lib/data/clearances";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/middleware/auth";
import { ROLES } from "@/lib/constants";
import { logServerError } from "@/lib/logging";
import { z } from "zod";

const UpdateEvaluationSchema = z.object({
  evaluationId: z.number(),
  status: z.enum(["Pending", "Cleared", "Not Cleared"]),
  remarks: z.string().optional(),
});

export async function saveOfficeEvaluation(
  evaluationId: number,
  status: string,
  remarks?: string
): Promise<void> {
  await requireRole(ROLES.OFFICE);
  const session = await getSession();
  if (!session?.office || !session.campus) {
    throw new Error("Your office account is missing campus or office assignment.");
  }

  const validated = UpdateEvaluationSchema.parse({
    evaluationId,
    status,
    remarks,
  });

  if (
    validated.status === "Not Cleared" &&
    !validated.remarks?.trim()
  ) {
    throw new Error("Remarks are required when status is Not Cleared.");
  }

  try {
    updateOfficeEvaluation(
      validated.evaluationId,
      session.office,
      session.campus,
      validated.status,
      validated.remarks?.trim() ?? ""
    );
    revalidatePath("/office/dashboard");
    revalidatePath("/registrar/dashboard");
    revalidatePath("/registrar/monitoring");
  } catch (error) {
    logServerError("office.evaluations.update", error);
    throw error;
  }
}

export async function clearAllStudents(
  clearanceId: number,
  officeKey: string
): Promise<void> {
  await requireRole(ROLES.OFFICE);
  const session = await getSession();
  if (!session?.office || !session.campus) {
    throw new Error("Your office account is missing campus or office assignment.");
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  try {
    // Get the office_id for this clearance and office key
    const { data: clearanceOffice, error: officeError } = await supabase
      .from("clearance_offices")
      .select("office_id")
      .eq("clearance_id", clearanceId)
      .eq("office_key", officeKey)
      .maybeSingle();

    if (officeError || !clearanceOffice) {
      throw new Error(`Failed to find office: ${officeError?.message}`);
    }

    // Update all student clearance statuses for this office to "cleared"
    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update({ status: "cleared" })
      .eq("office_id", clearanceOffice.office_id);

    if (updateError) {
      throw new Error(`Failed to clear students: ${updateError.message}`);
    }

    revalidatePath("/office/dashboard");
    revalidatePath("/registrar/dashboard");
    revalidatePath("/registrar/monitoring");
  } catch (error) {
    logServerError("office.evaluations.clearAll", error);
    throw error;
  }
}
