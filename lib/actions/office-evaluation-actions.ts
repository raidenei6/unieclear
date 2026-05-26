"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { updateOfficeEvaluation } from "@/lib/data/clearances";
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
