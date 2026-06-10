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
  status: z.enum(["hold", "cleared", "not_cleared"]),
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

  // Remove validation - remarks are only required for "hold" status
  // "not_cleared" is used when releasing a hold, which should not require remarks

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Supabase admin client is not configured.");
    }

    // Get the student clearance status record
    const { data: statusRecord, error: statusError } = await supabase
      .from("student_clearance_statuses")
      .select("id, office_id")
      .eq("id", validated.evaluationId)
      .single();

    if (statusError || !statusRecord) {
      throw new Error(`Failed to find student clearance status: ${statusError?.message}`);
    }

    // Get the school_id from student_clearances
    const { data: studentClearance, error: scError } = await supabase
      .from("student_clearances")
      .select("school_id")
      .eq("student_clearance_id", (
        await supabase
          .from("student_clearance_statuses")
          .select("student_clearance_id")
          .eq("id", validated.evaluationId)
          .single()
      ).data?.student_clearance_id)
      .single();

    if (scError || !studentClearance) {
      throw new Error(`Failed to find student clearance: ${scError?.message}`);
    }

    // Update the student clearance status
    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update({ 
        status: validated.status,
        remarks: validated.remarks?.trim() ?? ""
      })
      .eq("id", validated.evaluationId);

    if (updateError) {
      throw new Error(`Failed to update evaluation: ${updateError.message}`);
    }

    // If status is "hold" and remarks are provided, insert into held_students table
    if (validated.status === "hold" && validated.remarks?.trim()) {
      // Check if a hold record already exists
      const { data: existingHold } = await supabase
        .from("held_students")
        .select("hold_id")
        .eq("student_clearance_status_id", validated.evaluationId)
        .maybeSingle();

      if (!existingHold) {
        // Insert new hold record
        const { error: holdError } = await supabase
          .from("held_students")
          .insert({
            student_clearance_status_id: validated.evaluationId,
            office_id: statusRecord.office_id,
            school_id: studentClearance.school_id,
            remarks: validated.remarks.trim(),
          });

        if (holdError) {
          throw new Error(`Failed to create hold record: ${holdError.message}`);
        }
      } else {
        // Update existing hold record
        const { error: holdUpdateError } = await supabase
          .from("held_students")
          .update({ 
            remarks: validated.remarks.trim(),
            released_at: null
          })
          .eq("student_clearance_status_id", validated.evaluationId);

        if (holdUpdateError) {
          throw new Error(`Failed to update hold record: ${holdUpdateError.message}`);
        }
      }
    } else if (validated.status === "cleared" || validated.status === "not_cleared") {
      // If status is cleared or not_cleared, release any existing hold
      await supabase
        .from("held_students")
        .update({ released_at: new Date().toISOString() })
        .eq("student_clearance_status_id", validated.evaluationId);

      // Insert into cleared_students table only if status is "cleared"
      if (validated.status === "cleared") {
        const { data: existingClear } = await supabase
          .from("cleared_students")
          .select("clear_id")
          .eq("student_clearance_status_id", validated.evaluationId)
          .maybeSingle();

        if (!existingClear) {
          const { error: clearError } = await supabase
            .from("cleared_students")
            .insert({
              student_clearance_status_id: validated.evaluationId,
              office_id: statusRecord.office_id,
              school_id: studentClearance.school_id,
            });

          if (clearError) {
            throw new Error(`Failed to create clear record: ${clearError.message}`);
          }
        }
      }
    }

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

    // Get all student clearance status IDs for this office that are not held
    const { data: statusRecords, error: statusError } = await supabase
      .from("student_clearance_statuses")
      .select("id")
      .eq("office_id", clearanceOffice.office_id);

    if (statusError) {
      throw new Error(`Failed to fetch student statuses: ${statusError.message}`);
    }

    // Get all held student clearance status IDs for this office
    const statusIds = (statusRecords ?? []).map((s) => s.id);
    const { data: heldRecords, error: heldError } = await supabase
      .from("held_students")
      .select("student_clearance_status_id")
      .in("student_clearance_status_id", statusIds)
      .is("released_at", null);

    if (heldError) {
      throw new Error(`Failed to fetch held students: ${heldError?.message}`);
    }

    const heldStatusIds = new Set((heldRecords ?? []).map((h) => h.student_clearance_status_id));

    // Update all student clearance statuses for this office to "cleared", except held ones
    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update({ status: "cleared" })
      .eq("office_id", clearanceOffice.office_id)
      .not("id", "in", `(${Array.from(heldStatusIds).join(',')})`);

    if (updateError) {
      throw new Error(`Failed to clear students: ${updateError.message}`);
    }

    // Get the status IDs that were actually cleared
    const clearedStatusIds = statusIds.filter(id => !heldStatusIds.has(id));

    // Insert cleared records into cleared_students table
    if (clearedStatusIds.length > 0) {
      // Get school_ids for the cleared students
      const { data: clearedStatuses, error: clearedStatusError } = await supabase
        .from("student_clearance_statuses")
        .select("id, student_clearances!inner(school_id)")
        .in("id", clearedStatusIds);

      if (clearedStatusError) {
        throw new Error(`Failed to fetch cleared statuses: ${clearedStatusError.message}`);
      }

      // Insert into cleared_students table
      const clearInserts = (clearedStatuses ?? []).map((cs: any) => ({
        student_clearance_status_id: cs.id,
        office_id: clearanceOffice.office_id,
        school_id: Array.isArray(cs.student_clearances) 
          ? cs.student_clearances[0]?.school_id 
          : cs.student_clearances?.school_id,
      }));

      const { error: clearInsertError } = await supabase
        .from("cleared_students")
        .insert(clearInserts);

      if (clearInsertError) {
        throw new Error(`Failed to insert cleared records: ${clearInsertError.message}`);
      }
    }

    revalidatePath("/office/dashboard");
    revalidatePath("/registrar/dashboard");
    revalidatePath("/registrar/monitoring");
  } catch (error) {
    logServerError("office.evaluations.clearAll", error);
    throw error;
  }
}

export async function unclearAllStudents(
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

    // Update all student clearance statuses for this office to "not_cleared", except held ones
    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update({ status: "not_cleared" })
      .eq("office_id", clearanceOffice.office_id);

    if (updateError) {
      throw new Error(`Failed to unclear students: ${updateError.message}`);
    }

    revalidatePath("/office/dashboard");
    revalidatePath("/registrar/dashboard");
    revalidatePath("/registrar/monitoring");
  } catch (error) {
    logServerError("office.evaluations.unclearAll", error);
    throw error;
  }
}
