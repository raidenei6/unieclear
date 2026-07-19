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

// The "Student Development Services" office is the final approver for
// INTERNAL clearances: it may only clear a student once every other office on
// that student's internal clearance has already cleared them. We recognize it
// by its office_key for reliable identification.
const SDS_OFFICE_KEY = "student_development_services";
const STUDENT_ORGANIZATION_OFFICE_KEY = "student_organization";

type SdsGate =
  | { applies: false }
  | { applies: true; blocked: boolean; pendingOffices: string[] };

type CountersignGate =
  | { applies: false }
  | { applies: true; blocked: boolean; countersignStatus: string };

type SubUserApprovalGate =
  | { applies: false }
  | { applies: true; blocked: boolean; approvalStatus: string };

/**
 * Evaluate the countersign gate for a single student clearance status.
 * Returns `applies: false` when the gate is irrelevant (office has no countersigners).
 * Otherwise reports whether clearing is blocked and the current countersign status.
 */
async function evaluateCountersignGate(
  supabase: ReturnType<typeof createAdminClient>,
  statusId: number,
  officeId: number
): Promise<CountersignGate> {
  if (!supabase) {
    return { applies: false };
  }

  // Check if this office has any countersigners assigned
  const { data: countersigners, error: countersignerError } = await supabase
    .from("office_countersigners")
    .select("id")
    .eq("office_id", officeId)
    .limit(1);

  if (countersignerError || !countersigners || countersigners.length === 0) {
    // No countersigners assigned, gate doesn't apply
    return { applies: false };
  }

  // Get the current countersign status for this student clearance status
  const { data: statusRecord, error: statusError } = await supabase
    .from("student_clearance_statuses")
    .select("countersign_status")
    .eq("id", statusId)
    .maybeSingle();

  if (statusError || !statusRecord) {
    return { applies: false };
  }

  // Gate applies - check if countersign is approved
  const isBlocked = statusRecord.countersign_status !== "countersigned";
  return {
    applies: true,
    blocked: isBlocked,
    countersignStatus: statusRecord.countersign_status || "pending",
  };
}

/**
 * Evaluate the sub-user approval gate for Student Organization office.
 * Returns `applies: false` when the gate is irrelevant (not student org office or no sub-user assigned).
 * Otherwise reports whether clearing is blocked and the current approval status.
 */
async function evaluateSubUserApprovalGate(
  supabase: ReturnType<typeof createAdminClient>,
  statusId: number,
  officeId: number
): Promise<SubUserApprovalGate> {
  if (!supabase) {
    return { applies: false };
  }

  // Check if this is the Student Organization office
  const { data: office } = await supabase
    .from("offices")
    .select("office_key")
    .eq("office_id", officeId)
    .maybeSingle();

  if (office?.office_key !== STUDENT_ORGANIZATION_OFFICE_KEY) {
    // Not student org office, gate doesn't apply
    return { applies: false };
  }

  // Check both the assignment table (new approach) and legacy assigned_sub_user_id
  let hasAssignment = false;
  let subUserApproved = false;

  // First, check the assignment table
  const { data: assignment, error: assignmentError } = await supabase
    .from("student_sub_user_assignments")
    .select("approved_at")
    .eq("student_clearance_status_id", statusId)
    .maybeSingle();

  if (!assignmentError && assignment) {
    hasAssignment = true;
    subUserApproved = assignment.approved_at !== null;
  }

  // If not found in assignment table, check legacy assigned_sub_user_id
  if (!hasAssignment) {
    const { data: statusRecord, error: statusError } = await supabase
      .from("student_clearance_statuses")
      .select("assigned_sub_user_id, sub_user_approved_at")
      .eq("id", statusId)
      .maybeSingle();

    if (statusError || !statusRecord) {
      return { applies: false };
    }

    if (statusRecord.assigned_sub_user_id) {
      hasAssignment = true;
      subUserApproved = statusRecord.sub_user_approved_at !== null;
    }
  }

  // If no sub-user is assigned, gate doesn't apply (fallback to office approval)
  if (!hasAssignment) {
    return { applies: false };
  }

  // Gate applies - check if sub-user has approved
  const isBlocked = !subUserApproved;
  return {
    applies: true,
    blocked: isBlocked,
    approvalStatus: isBlocked ? "pending" : "approved",
  };
}

/**
 * Evaluate the internal-clearance gate for a single student clearance status.
 * Returns `applies: false` when the gate is irrelevant (office is not SDS, or
 * the clearance is not internal). Otherwise reports whether clearing is blocked
 * and which offices are still pending.
 */
async function evaluateSdsInternalGate(
  supabase: ReturnType<typeof createAdminClient>,
  officeId: number,
  studentClearanceId: number | null | undefined
): Promise<SdsGate> {
  console.log("[SDS Gate] evaluateSdsInternalGate called with office_id:", officeId, "student_clearance_id:", studentClearanceId);
  if (!supabase || studentClearanceId == null) {
    console.log("[SDS Gate] Early return: supabase or studentClearanceId is null");
    return { applies: false };
  }

  // Is the acting office the Student Development Services office?
  const { data: office } = await supabase
    .from("offices")
    .select("office_key, title")
    .eq("office_id", officeId)
    .maybeSingle();

  console.log("[SDS Gate] Office data:", office);
  const isSds = office?.office_key === SDS_OFFICE_KEY;
  console.log("[SDS Gate] isSds:", isSds, "office_key:", office?.office_key, "SDS_OFFICE_KEY:", SDS_OFFICE_KEY);
  if (!isSds) {
    console.log("[SDS Gate] Early return: not SDS office");
    return { applies: false };
  }

  // Is this an internal clearance?
  const { data: studentClearance } = await supabase
    .from("student_clearances")
    .select("clearance_id")
    .eq("student_clearance_id", studentClearanceId)
    .maybeSingle();

  console.log("[SDS Gate] studentClearance:", studentClearance);
  if (!studentClearance) {
    console.log("[SDS Gate] Early return: no studentClearance found");
    return { applies: false };
  }

  const { data: clearance } = await supabase
    .from("clearances")
    .select("clearance_type")
    .eq("clearance_id", studentClearance.clearance_id)
    .maybeSingle();

  console.log("[SDS Gate] clearance:", clearance, "clearance_type:", clearance?.clearance_type);
  if (clearance?.clearance_type !== "internal") {
    console.log("[SDS Gate] Early return: not internal clearance");
    return { applies: false };
  }

  // Are all OTHER offices on this student's internal clearance cleared?
  const { data: otherStatuses } = await supabase
    .from("student_clearance_statuses")
    .select("office_id, status")
    .eq("student_clearance_id", studentClearanceId)
    .neq("office_id", officeId);

  console.log("[SDS Gate] otherStatuses:", otherStatuses);
  const pending = (otherStatuses ?? []).filter((s) => s.status !== "cleared");
  console.log("[SDS Gate] pending offices:", pending);
  if (pending.length === 0) {
    console.log("[SDS Gate] All other offices cleared, allowing SDS to clear");
    return { applies: true, blocked: false, pendingOffices: [] };
  }

  // Resolve the pending offices' titles for a helpful message.
  const pendingOfficeIds = Array.from(
    new Set(pending.map((s) => s.office_id).filter((v) => v != null))
  );
  const { data: pendingOfficeRows } = pendingOfficeIds.length
    ? await supabase
        .from("offices")
        .select("office_id, title")
        .in("office_id", pendingOfficeIds)
    : { data: [] };

  const titleById = new Map(
    (pendingOfficeRows ?? []).map((o) => [o.office_id, o.title])
  );
  const pendingOffices = pendingOfficeIds.map(
    (id) => titleById.get(id) ?? `Office #${id}`
  );

  console.log("[SDS Gate] Blocking SDS clearance, pending offices:", pendingOffices);
  return { applies: true, blocked: true, pendingOffices };
}

/**
 * Bulk variant of the sub-user approval gate for Student Organization office.
 * Returns the set of status IDs that must NOT be cleared because the assigned
 * sub-user has not yet approved. Returns an empty set when the gate does not
 * apply (office isn't Student Organization, or no sub-user is assigned).
 */
async function subUserApprovalBulkIneligibleStatusIds(
  supabase: ReturnType<typeof createAdminClient>,
  officeId: number,
  statusRecords: { id: number }[]
): Promise<Set<number>> {
  const ineligible = new Set<number>();
  if (!supabase || statusRecords.length === 0) return ineligible;

  // Check if this is the Student Organization office
  const { data: office } = await supabase
    .from("offices")
    .select("office_key")
    .eq("office_id", officeId)
    .maybeSingle();

  if (office?.office_key !== STUDENT_ORGANIZATION_OFFICE_KEY) {
    return ineligible;
  }

  const statusIds = statusRecords.map((s) => s.id);

  // Check the assignment table for pending approvals
  const { data: assignments } = await supabase
    .from("student_sub_user_assignments")
    .select("student_clearance_status_id, approved_at")
    .in("student_clearance_status_id", statusIds);

  if (assignments) {
    for (const assignment of assignments) {
      if (assignment.approved_at === null) {
        ineligible.add(assignment.student_clearance_status_id);
      }
    }
  }

  // Also check legacy assigned_sub_user_id for statuses not in assignment table
  const assignedStatusIds = new Set(assignments?.map((a) => a.student_clearance_status_id) || []);
  const legacyStatusIds = statusIds.filter((id) => !assignedStatusIds.has(id));

  if (legacyStatusIds.length > 0) {
    const { data: legacyStatuses } = await supabase
      .from("student_clearance_statuses")
      .select("id, assigned_sub_user_id, sub_user_approved_at")
      .in("id", legacyStatusIds);

    if (legacyStatuses) {
      for (const status of legacyStatuses) {
        if (status.assigned_sub_user_id && status.sub_user_approved_at === null) {
          ineligible.add(status.id);
        }
      }
    }
  }

  return ineligible;
}

/**
 * Bulk variant of the gate for clearAllStudents. Given the SDS office's status
 * rows, returns the set of status IDs that must NOT be cleared because the
 * student is not yet cleared by every other office on their internal clearance.
 * Returns an empty set when the gate does not apply (office isn't SDS, or none
 * of the statuses belong to internal clearances).
 */
async function sdsBulkIneligibleStatusIds(
  supabase: ReturnType<typeof createAdminClient>,
  officeId: number,
  statusRecords: { id: number; student_clearance_id: number | null }[]
): Promise<Set<number>> {
  const ineligible = new Set<number>();
  if (!supabase || statusRecords.length === 0) return ineligible;

  // Is the acting office the Student Development Services office?
  const { data: office } = await supabase
    .from("offices")
    .select("office_key")
    .eq("office_id", officeId)
    .maybeSingle();

  const isSds = office?.office_key === SDS_OFFICE_KEY;
  if (!isSds) return ineligible;

  const studentClearanceIds = Array.from(
    new Set(
      statusRecords
        .map((s) => s.student_clearance_id)
        .filter((v): v is number => v != null)
    )
  );
  if (studentClearanceIds.length === 0) return ineligible;

  // Limit the gate to internal clearances.
  const { data: studentClearances } = await supabase
    .from("student_clearances")
    .select("student_clearance_id, clearance_id")
    .in("student_clearance_id", studentClearanceIds);

  const clearanceIds = Array.from(
    new Set((studentClearances ?? []).map((sc) => sc.clearance_id))
  );
  const { data: clearances } = clearanceIds.length
    ? await supabase
        .from("clearances")
        .select("clearance_id, clearance_type")
        .in("clearance_id", clearanceIds)
    : { data: [] };

  const internalClearanceIds = new Set(
    (clearances ?? [])
      .filter((c) => c.clearance_type === "internal")
      .map((c) => c.clearance_id)
  );
  const internalStudentClearanceIds = new Set(
    (studentClearances ?? [])
      .filter((sc) => internalClearanceIds.has(sc.clearance_id))
      .map((sc) => sc.student_clearance_id)
  );
  if (internalStudentClearanceIds.size === 0) return ineligible;

  // Fetch the other offices' statuses for all relevant internal clearances and
  // mark any student that still has a non-cleared office as ineligible.
  const { data: otherStatuses } = await supabase
    .from("student_clearance_statuses")
    .select("student_clearance_id, office_id, status")
    .in("student_clearance_id", Array.from(internalStudentClearanceIds))
    .neq("office_id", officeId);

  const blockedStudentClearanceIds = new Set<number>();
  for (const s of otherStatuses ?? []) {
    if (s.status !== "cleared") blockedStudentClearanceIds.add(s.student_clearance_id);
  }

  for (const rec of statusRecords) {
    if (
      rec.student_clearance_id != null &&
      blockedStudentClearanceIds.has(rec.student_clearance_id)
    ) {
      ineligible.add(rec.id);
    }
  }

  return ineligible;
}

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
      .select("id, office_id, student_clearance_id")
      .eq("id", validated.evaluationId)
      .single();

    if (statusError || !statusRecord) {
      throw new Error(`Failed to find student clearance status: ${statusError?.message}`);
    }

    // Countersign gate: if the office has countersigners, the student must be countersigned before clearing
    if (validated.status === "cleared") {
      const countersignGate = await evaluateCountersignGate(
        supabase,
        validated.evaluationId,
        statusRecord.office_id
      );
      if (countersignGate.applies && countersignGate.blocked) {
        throw new Error(
          `This student cannot be cleared yet. A countersigner must approve this clearance first. Current countersign status: ${countersignGate.countersignStatus}.`
        );
      }
    }

    // Sub-user approval gate: for Student Organization office, the assigned sub-user must approve before clearing
    if (validated.status === "cleared") {
      const subUserApprovalGate = await evaluateSubUserApprovalGate(
        supabase,
        validated.evaluationId,
        statusRecord.office_id
      );
      if (subUserApprovalGate.applies && subUserApprovalGate.blocked) {
        throw new Error(
          `This student cannot be cleared yet. The assigned sub-user must approve this clearance first. Current approval status: ${subUserApprovalGate.approvalStatus}.`
        );
      }
    }

    // Internal-clearance gate: the Student Development Services office may only
    // clear a student after every other office has cleared them.
    if (validated.status === "cleared") {
      console.log("[SDS Gate] Checking gate for office_id:", statusRecord.office_id, "student_clearance_id:", statusRecord.student_clearance_id);
      const gate = await evaluateSdsInternalGate(
        supabase,
        statusRecord.office_id,
        statusRecord.student_clearance_id
      );
      console.log("[SDS Gate] Gate result:", gate);
      if (gate.applies && gate.blocked) {
        throw new Error(
          `This student cannot be cleared yet. Student Development Services clears last for internal clearance — the following office(s) must clear the student first: ${gate.pendingOffices.join(", ")}.`
        );
      }
    }

    // Flag gate: prevent clearing/approving students who are flagged by signatory or executive board
    if (validated.status === "cleared") {
      console.log("[Flag Gate] Checking flag status for evaluationId:", validated.evaluationId);
      const { data: flaggedStatus, error: flaggedError } = await supabase
        .from("student_clearance_statuses")
        .select("flagged_at, executive_flagged_at, flagger_name, executive_flagger_name")
        .eq("id", validated.evaluationId)
        .single();

      console.log("[Flag Gate] Flagged status check:", { flaggedStatus, flaggedError });

      if (!flaggedError && flaggedStatus) {
        if (flaggedStatus.flagged_at || flaggedStatus.executive_flagged_at) {
          const flaggers = [];
          if (flaggedStatus.flagged_at && flaggedStatus.flagger_name) {
            flaggers.push(`Signatory (${flaggedStatus.flagger_name})`);
          }
          if (flaggedStatus.executive_flagged_at && flaggedStatus.executive_flagger_name) {
            flaggers.push(`Executive Board (${flaggedStatus.executive_flagger_name})`);
          }
          console.log("[Flag Gate] Student is flagged by:", flaggers);
          throw new Error(
            `This student cannot be cleared because they are flagged by: ${flaggers.join(", ")}. The flag must be removed before clearing.`
          );
        }
      }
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
    const updateData: any = {
      status: validated.status,
      remarks: validated.remarks?.trim() ?? ""
    };
    
    // Always update cleared_at timestamp when status is cleared
    // This ensures the date reflects the most recent clearance action
    if (validated.status === "cleared") {
      updateData.cleared_at = new Date().toISOString();
    }
    
    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update(updateData)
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
      .select("id, student_clearance_id")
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

    // Sub-user approval gate: if this is the Student Organization office,
    // only clear students whose assigned sub-user has approved.
    const subUserApprovalIneligibleIds = await subUserApprovalBulkIneligibleStatusIds(
      supabase,
      clearanceOffice.office_id,
      statusRecords ?? []
    );

    // Internal-clearance gate: if this is the Student Development Services office
    // on an internal clearance, only clear students who are already cleared by
    // every other office. Others are skipped (left as-is) rather than cleared.
    const sdsIneligibleStatusIds = await sdsBulkIneligibleStatusIds(
      supabase,
      clearanceOffice.office_id,
      statusRecords ?? []
    );

    // Flag check: skip students who are flagged by signatory or executive board
    const flaggedStatusIds = new Set<number>();
    const { data: flaggedRecords, error: flaggedError } = await supabase
      .from("student_clearance_statuses")
      .select("id")
      .in("id", statusIds)
      .not("flagged_at", "is", null);

    if (!flaggedError && flaggedRecords) {
      flaggedRecords.forEach((record: any) => flaggedStatusIds.add(record.id));
    }

    // Also check for executive flags
    const { data: executiveFlaggedRecords, error: executiveFlaggedError } = await supabase
      .from("student_clearance_statuses")
      .select("id")
      .in("id", statusIds)
      .not("executive_flagged_at", "is", null);

    if (!executiveFlaggedError && executiveFlaggedRecords) {
      executiveFlaggedRecords.forEach((record: any) => flaggedStatusIds.add(record.id));
    }

    const skipStatusIds = new Set<number>([
      ...heldStatusIds,
      ...subUserApprovalIneligibleIds,
      ...sdsIneligibleStatusIds,
      ...flaggedStatusIds,
    ]);

    // Check if this office has countersigners - if so, bulk clear should not be allowed
    const { data: hasCountersigners } = await supabase
      .from("office_countersigners")
      .select("id")
      .eq("office_id", clearanceOffice.office_id)
      .limit(1);

    if (hasCountersigners && hasCountersigners.length > 0) {
      throw new Error(
        "Bulk clear is not available for offices with countersigners. Each student must be individually countersigned before clearing."
      );
    }

    // Update all student clearance statuses for this office to "cleared", except skipped ones
    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update({ 
        status: "cleared",
        cleared_at: new Date().toISOString(),
        sub_user_approved_at: null,
        sub_user_approved_by: null,
        sub_user_approval_remarks: null,
      })
      .eq("office_id", clearanceOffice.office_id)
      .not("id", "in", `(${Array.from(skipStatusIds).join(',') || "0"})`);

    if (updateError) {
      throw new Error(`Failed to clear students: ${updateError.message}`);
    }

    // Get the status IDs that were actually cleared
    const clearedStatusIds = statusIds.filter(id => !skipStatusIds.has(id));

    // Clear sub-user assignments for the cleared students (for offices using assignment system)
    if (clearedStatusIds.length > 0) {
      const { error: assignmentClearError } = await supabase
        .from("student_sub_user_assignments")
        .update({
          approved_at: null,
          approval_remarks: null,
        })
        .in("student_clearance_status_id", clearedStatusIds);

      if (assignmentClearError) {
        throw new Error(`Failed to clear sub-user assignments: ${assignmentClearError.message}`);
      }
    }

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

/**
 * Check if a student can be cleared by SDS for internal clearance.
 * Returns true if the student is clearable, false if blocked by pending offices.
 */
export async function checkStudentClearableBySDS(
  evaluationId: number
): Promise<{ clearable: boolean; pendingOffices?: string[] }> {
  const session = await getSession();
  if (!session?.office || !session.campus) {
    throw new Error("Your office account is missing campus or office assignment.");
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  try {
    // Get the student clearance status record
    const { data: statusRecord, error: statusError } = await supabase
      .from("student_clearance_statuses")
      .select("id, office_id, student_clearance_id")
      .eq("id", evaluationId)
      .single();

    if (statusError || !statusRecord) {
      throw new Error(`Failed to find student clearance status: ${statusError?.message}`);
    }

    // Check if this is SDS office
    // The office_id in student_clearance_statuses references clearance_offices, not offices
    const { data: clearanceOffice } = await supabase
      .from("clearance_offices")
      .select("office_key")
      .eq("office_id", statusRecord.office_id)
      .maybeSingle();

    const isSds = clearanceOffice?.office_key === SDS_OFFICE_KEY;

    if (!isSds) {
      // Not SDS, so always clearable
      return { clearable: true };
    }

    // Check if this is an internal clearance
    const { data: studentClearance } = await supabase
      .from("student_clearances")
      .select("clearance_id")
      .eq("student_clearance_id", statusRecord.student_clearance_id)
      .maybeSingle();

    if (!studentClearance) {
      return { clearable: true };
    }

    const { data: clearance } = await supabase
      .from("clearances")
      .select("clearance_type")
      .eq("clearance_id", studentClearance.clearance_id)
      .maybeSingle();

    if (clearance?.clearance_type !== "internal" && clearance?.clearance_type !== "non_graduating" && clearance?.clearance_type !== "graduating") {
      // Not internal, non-graduating, or graduating clearance, so always clearable
      return { clearable: true };
    }

    // Get the clearance_id from student_clearances (needed for both dean check and internal check)
    const { data: studentClearanceWithClearanceId } = await supabase
      .from("student_clearances")
      .select("clearance_id")
      .eq("student_clearance_id", statusRecord.student_clearance_id)
      .maybeSingle();

    if (!studentClearanceWithClearanceId) {
      return { clearable: true };
    }

    // For non-graduating and graduating, specifically check if dean has cleared
    if (clearance?.clearance_type === "non_graduating" || clearance?.clearance_type === "graduating") {
      // Get all offices in this clearance and filter for dean
      const { data: allOffices } = await supabase
        .from("clearance_offices")
        .select("office_id, office_key, office_name")
        .eq("clearance_id", studentClearanceWithClearanceId.clearance_id);

      // Find dean office by filtering client-side
      const deanOffice = allOffices?.find(o => 
        o.office_key === "dean" || 
        o.office_key?.toLowerCase().includes("dean") ||
        o.office_name?.toLowerCase().includes("dean")
      );

      if (deanOffice) {
        // Check if dean has cleared this student
        const { data: deanStatus } = await supabase
          .from("student_clearance_statuses")
          .select("status")
          .eq("student_clearance_id", statusRecord.student_clearance_id)
          .eq("office_id", deanOffice.office_id)
          .maybeSingle();

        if (!deanStatus || deanStatus.status !== "cleared") {
          return { clearable: false, pendingOffices: ["Dean"] };
        }
        // Dean has cleared
        return { clearable: true };
      }
      // No dean office found in this clearance period - treat as pending (require dean configuration)
      return { clearable: false, pendingOffices: ["Dean (Not Configured)"] };
    }

    // For internal clearance, check if all other offices have cleared this student
    // We need to filter to only check offices that are part of the same clearance
    const { data: otherStatuses } = await supabase
      .from("student_clearance_statuses")
      .select("office_id, status")
      .eq("student_clearance_id", statusRecord.student_clearance_id)
      .neq("office_id", statusRecord.office_id);

    // Get all office_ids for this clearance period
    const { data: clearanceOffices } = await supabase
      .from("clearance_offices")
      .select("office_id")
      .eq("clearance_id", studentClearanceWithClearanceId.clearance_id);

    const clearanceOfficeIds = new Set((clearanceOffices ?? []).map((co) => co.office_id));

    // Filter otherStatuses to only include offices in this clearance period
    const relevantStatuses = (otherStatuses ?? []).filter((s) =>
      clearanceOfficeIds.has(s.office_id)
    );

    const pending = relevantStatuses.filter((s) => s.status !== "cleared");

    if (pending.length === 0) {
      return { clearable: true };
    }

    // Get pending office names from clearance_offices table
    const pendingOfficeIds = Array.from(
      new Set(pending.map((s) => s.office_id).filter((v) => v != null))
    );
    const { data: pendingOfficeRows } = pendingOfficeIds.length
      ? await supabase
          .from("clearance_offices")
          .select("office_id, office_name")
          .in("office_id", pendingOfficeIds)
      : { data: [] };

    const nameById = new Map(
      (pendingOfficeRows ?? []).map((o) => [o.office_id, o.office_name])
    );
    const pendingOffices = pendingOfficeIds.map(
      (id) => nameById.get(id) ?? `Office #${id}`
    );

    return { clearable: false, pendingOffices };
  } catch (error) {
    logServerError("office.evaluations.checkClearable", error);
    // On error, default to clearable to avoid blocking UI
    return { clearable: true };
  }
}

export async function assignSubUserToStudent(
  evaluationId: number,
  subUserId: number | null
): Promise<{ message: string }> {
  const session = await getSession();

  if (!session || session.role !== ROLES.OFFICE) {
    throw new Error("Forbidden: Only office users can assign sub-users");
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  try {
    // Get the student clearance status record
    const { data: statusRecord, error: statusError } = await supabase
      .from("student_clearance_statuses")
      .select("id, office_id")
      .eq("id", evaluationId)
      .single();

    if (statusError || !statusRecord) {
      throw new Error(`Failed to find student clearance status: ${statusError?.message}`);
    }

    // Get the office_key from clearance_offices
    const { data: clearanceOffice, error: clearanceOfficeError } = await supabase
      .from("clearance_offices")
      .select("office_key")
      .eq("office_id", statusRecord.office_id)
      .maybeSingle();

    if (clearanceOfficeError) {
      throw new Error(`Failed to find clearance office: ${clearanceOfficeError.message}`);
    }

    // Verify this is Student Organization or Student Government office
    const officeKey = clearanceOffice?.office_key;
    const isStudentOrg = officeKey === STUDENT_ORGANIZATION_OFFICE_KEY;
    const isStudentGov = officeKey?.toLowerCase()?.includes("student_government") || officeKey === "ssg";

    if (!officeKey) {
      throw new Error(`Office not found`);
    }

    // For Student Organization: use legacy single assignment
    if (isStudentOrg) {
      // If subUserId is provided, verify it exists and is active
      if (subUserId !== null) {
        const { data: subUser, error: subUserError } = await supabase
          .from("office_sub_users")
          .select("sub_user_id, is_active")
          .eq("sub_user_id", subUserId)
          .maybeSingle();

        if (subUserError || !subUser) {
          throw new Error("Sub-user not found");
        }

        if (!subUser.is_active) {
          throw new Error("Cannot assign an inactive sub-user");
        }
      }

      // Update the assignment
      const { error: updateError } = await supabase
        .from("student_clearance_statuses")
        .update({
          assigned_sub_user_id: subUserId,
          sub_user_approved_at: null, // Reset approval when reassigning
          sub_user_approved_by: null,
          sub_user_approval_remarks: null,
        })
        .eq("id", evaluationId);

      if (updateError) {
        throw new Error(`Failed to assign sub-user: ${updateError.message}`);
      }

      revalidatePath("/office/dashboard");

      return { message: subUserId ? "Sub-user assigned successfully" : "Sub-user assignment removed" };
    }

    // For Student Government: use multi-level assignments
    if (isStudentGov) {
      // If subUserId is null, remove all assignments for this student
      if (subUserId === null) {
        const { error: deleteError } = await supabase
          .from("student_sub_user_assignments")
          .delete()
          .eq("student_clearance_status_id", evaluationId);

        if (deleteError) {
          throw new Error(`Failed to remove sub-user assignments: ${deleteError.message}`);
        }

        revalidatePath("/office/dashboard");
        return { message: "Sub-user assignments removed" };
      }

      // Get sub-user details including position
      const { data: subUser, error: subUserError } = await supabase
        .from("office_sub_users")
        .select("sub_user_id, is_active, position_id")
        .eq("sub_user_id", subUserId)
        .maybeSingle();

      if (subUserError || !subUser) {
        throw new Error("Sub-user not found");
      }

      if (!subUser.is_active) {
        throw new Error("Cannot assign an inactive sub-user");
      }

      if (!subUser.position_id) {
        throw new Error("Sub-user must have a position assigned");
      }

      // Get position details for approval order
      const { data: position, error: positionError } = await supabase
        .from("positions")
        .select("position_id, title, sort_order")
        .eq("position_id", subUser.position_id)
        .maybeSingle();

      if (positionError || !position) {
        throw new Error("Position not found");
      }

      // Check if this sub-user is already assigned
      const { data: existingAssignment, error: existingError } = await supabase
        .from("student_sub_user_assignments")
        .select("assignment_id")
        .eq("student_clearance_status_id", evaluationId)
        .eq("sub_user_id", subUserId)
        .maybeSingle();

      if (existingAssignment) {
        // Already assigned, no action needed
        return { message: "Sub-user already assigned" };
      }

      // Insert new assignment
      const { error: insertError } = await supabase
        .from("student_sub_user_assignments")
        .insert({
          student_clearance_status_id: evaluationId,
          sub_user_id: subUserId,
          position_id: subUser.position_id,
          approval_order: position.sort_order,
          assigned_at: new Date().toISOString(),
        });

      if (insertError) {
        throw new Error(`Failed to assign sub-user: ${insertError.message}`);
      }

      revalidatePath("/office/dashboard");
      return { message: "Sub-user assigned successfully" };
    }

    // For all other offices: use student_sub_user_assignments table
    // If subUserId is null, remove all assignments for this student
    if (subUserId === null) {
      const { error: deleteError } = await supabase
        .from("student_sub_user_assignments")
        .delete()
        .eq("student_clearance_status_id", evaluationId);

      if (deleteError) {
        throw new Error(`Failed to remove sub-user assignments: ${deleteError.message}`);
      }

      revalidatePath("/office/dashboard");
      return { message: "Sub-user assignments removed" };
    }

    // Verify sub-user exists and is active
    const { data: subUser, error: subUserError } = await supabase
      .from("office_sub_users")
      .select("sub_user_id, is_active, position_id")
      .eq("sub_user_id", subUserId)
      .maybeSingle();

    if (subUserError || !subUser) {
      throw new Error("Sub-user not found");
    }

    if (!subUser.is_active) {
      throw new Error("Cannot assign an inactive sub-user");
    }

    // Check if this sub-user is already assigned
    const { data: existingAssignment, error: existingError } = await supabase
      .from("student_sub_user_assignments")
      .select("assignment_id")
      .eq("student_clearance_status_id", evaluationId)
      .eq("sub_user_id", subUserId)
      .maybeSingle();

    if (existingAssignment) {
      // Already assigned, no action needed
      return { message: "Sub-user already assigned" };
    }

    // For offices without position_id, use the legacy assigned_sub_user_id field instead
    if (!subUser.position_id) {
      // Use the legacy approach for offices without positions
      const { error: updateError } = await supabase
        .from("student_clearance_statuses")
        .update({
          assigned_sub_user_id: subUserId,
          sub_user_approved_at: null,
          sub_user_approved_by: null,
          sub_user_approval_remarks: null,
        })
        .eq("id", evaluationId);

      if (updateError) {
        throw new Error(`Failed to assign sub-user: ${updateError.message}`);
      }

      revalidatePath("/office/dashboard");
      return { message: "Sub-user assigned successfully" };
    }

    // Insert new assignment with position_id
    const { error: insertError } = await supabase
      .from("student_sub_user_assignments")
      .insert({
        student_clearance_status_id: evaluationId,
        sub_user_id: subUserId,
        position_id: subUser.position_id,
        approval_order: 1, // Default approval order for single assignments
        assigned_at: new Date().toISOString(),
      });

    if (insertError) {
      throw new Error(`Failed to assign sub-user: ${insertError.message}`);
    }

    revalidatePath("/office/dashboard");
    return { message: "Sub-user assigned successfully" };
  } catch (error) {
    logServerError("office.evaluations.assignSubUser", error);
    throw error;
  }
}
