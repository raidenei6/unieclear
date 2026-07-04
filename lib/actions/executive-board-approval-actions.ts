"use server";

import { revalidatePath } from "next/cache";
import { getExecutiveBoardSession } from "@/lib/actions/executive-board-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logServerError } from "@/lib/logging";
import { z } from "zod";

const ApproveStudentSchema = z.object({
  statusId: z.number(),
  approved: z.boolean(),
  remarks: z.string().optional(),
});

const FlagStudentSchema = z.object({
  statusId: z.number(),
  flagged: z.boolean(),
  remarks: z.string().optional(),
});

export async function approveStudentClearanceByExecutiveBoard(
  data: z.infer<typeof ApproveStudentSchema>
): Promise<{ message: string }> {
  const session = await getExecutiveBoardSession();
  
  if (!session) {
    throw new Error("Forbidden: Executive board session required");
  }

  try {
    const validated = ApproveStudentSchema.parse(data);

    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Verify this executive board member is from YTAB organization and is President
    const { data: executiveBoardMember, error: memberError } = await supabase
      .from("executive_board")
      .select("board_member_id, position, organization_id")
      .eq("board_member_id", session.boardMemberId)
      .maybeSingle();

    if (memberError || !executiveBoardMember) {
      throw new Error("Executive board member not found");
    }

    // Get organization code separately
    const { data: organization, error: orgError } = await supabase
      .from("organizations")
      .select("organization_code")
      .eq("organization_id", executiveBoardMember.organization_id)
      .maybeSingle();

    if (orgError || !organization) {
      throw new Error("Organization not found");
    }

    const position = (executiveBoardMember as any).position;
    const organizationCode = (organization as any).organization_code;

    if (position?.toLowerCase() !== "president" && position?.toUpperCase() !== "ADVISER FOR ORG") {
      throw new Error("Only President or Adviser for Org can approve student clearances");
    }

    if (organizationCode !== "YTAB") {
      throw new Error("Only YTAB organization can approve student clearances");
    }

    // Flag gate: prevent approving students who are flagged by signatory or executive board
    if (validated.approved) {
      console.log("[Exec Board Flag Gate] Checking flag status for statusId:", validated.statusId);
      const { data: flaggedStatus, error: flaggedError } = await supabase
        .from("student_clearance_statuses")
        .select("flagged_at, executive_flagged_at, flagger_name, executive_flagger_name")
        .eq("id", validated.statusId)
        .single();

      console.log("[Exec Board Flag Gate] Flagged status check:", { flaggedStatus, flaggedError });

      if (!flaggedError && flaggedStatus) {
        if (flaggedStatus.flagged_at || flaggedStatus.executive_flagged_at) {
          const flaggers = [];
          if (flaggedStatus.flagged_at && flaggedStatus.flagger_name) {
            flaggers.push(`Signatory (${flaggedStatus.flagger_name})`);
          }
          if (flaggedStatus.executive_flagged_at && flaggedStatus.executive_flagger_name) {
            flaggers.push(`Executive Board (${flaggedStatus.executive_flagger_name})`);
          }
          console.log("[Exec Board Flag Gate] Student is flagged by:", flaggers);
          throw new Error(
            `This student cannot be approved because they are flagged by: ${flaggers.join(", ")}. The flag must be removed before approval.`
          );
        }
      }
    }

    // Update the executive board approval status
    const updateData: any = {
      executive_board_approved_at: validated.approved ? new Date().toISOString() : null,
      executive_board_approved_by: validated.approved ? null : null, // Executive board members may not have UUID user records
      executive_board_approval_remarks: validated.remarks || null,
    };

    // When revoking approval, also clear the office status and reset signatory approval
    if (!validated.approved) {
      updateData.cleared_at = null;
      updateData.status = 'not_cleared';
      updateData.sub_user_approved_at = null;
      updateData.sub_user_approved_by = null;
      updateData.sub_user_approval_remarks = null;
    }

    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update(updateData)
      .eq("id", validated.statusId);

    if (updateError) {
      throw new Error(`Failed to update approval: ${updateError.message}`);
    }

    revalidatePath("/executive-board/dashboard");

    return {
      message: validated.approved
        ? "Student clearance approved by Executive Board successfully"
        : "Student approval revoked by Executive Board successfully"
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("executiveBoard.approveStudent", error);
    throw error;
  }
}

export async function flagStudentClearanceByExecutiveBoard(
  data: z.infer<typeof FlagStudentSchema>
): Promise<{ message: string }> {
  const session = await getExecutiveBoardSession();

  if (!session) {
    throw new Error("Forbidden: Executive board session required");
  }

  try {
    const validated = FlagStudentSchema.parse(data);

    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Verify this executive board member is from YTAB organization and is President
    const { data: executiveBoardMember, error: memberError } = await supabase
      .from("executive_board")
      .select("board_member_id, position, organization_id, first_name, last_name")
      .eq("board_member_id", session.boardMemberId)
      .maybeSingle();

    if (memberError || !executiveBoardMember) {
      throw new Error("Executive board member not found");
    }

    // Get organization details separately
    const { data: organization, error: orgError } = await supabase
      .from("organizations")
      .select("organization_code, title")
      .eq("organization_id", executiveBoardMember.organization_id)
      .maybeSingle();

    if (orgError || !organization) {
      throw new Error("Organization not found");
    }

    const position = (executiveBoardMember as any).position;
    const organizationCode = (organization as any).organization_code;
    const organizationTitle = (organization as any).title;
    const flaggerName = `${(executiveBoardMember as any).last_name}, ${(executiveBoardMember as any).first_name}`;

    if (position?.toLowerCase() !== "president" && position?.toUpperCase() !== "ADVISER FOR ORG") {
      throw new Error("Only President or Adviser for Org can flag student clearances");
    }

    if (organizationCode !== "YTAB") {
      throw new Error("Only YTAB organization can flag student clearances");
    }

    // Update the flag status
    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update({
        executive_flagged_at: validated.flagged ? new Date().toISOString() : null,
        executive_flagged_by: null, // Executive board members may not have UUID user records
        executive_flagged_remarks: validated.remarks || null,
        executive_flagger_position: validated.flagged ? position : null,
        executive_flagger_organization: validated.flagged ? organizationTitle : null,
        executive_flagger_name: validated.flagged ? flaggerName : null,
      })
      .eq("id", validated.statusId);

    if (updateError) {
      throw new Error(`Failed to update flag: ${updateError.message}`);
    }

    revalidatePath("/executive-board/dashboard");

    return {
      message: validated.flagged
        ? "Student clearance flagged by Executive Board successfully"
        : "Student flag removed by Executive Board successfully"
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("executiveBoard.flagStudent", error);
    throw error;
  }
}

export async function bulkApproveStudentsByExecutiveBoard(
  statusIds: number[]
): Promise<{ message: string }> {
  const session = await getExecutiveBoardSession();

  if (!session) {
    throw new Error("Forbidden: Executive board session required");
  }

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Verify this executive board member is from YTAB organization and is President
    const { data: executiveBoardMember, error: memberError } = await supabase
      .from("executive_board")
      .select("board_member_id, position, organization_id")
      .eq("board_member_id", session.boardMemberId)
      .maybeSingle();

    if (memberError || !executiveBoardMember) {
      throw new Error("Executive board member not found");
    }

    // Get organization code separately
    const { data: organization, error: orgError } = await supabase
      .from("organizations")
      .select("organization_code")
      .eq("organization_id", executiveBoardMember.organization_id)
      .maybeSingle();

    if (orgError || !organization) {
      throw new Error("Organization not found");
    }

    const position = (executiveBoardMember as any).position;
    const organizationCode = (organization as any).organization_code;

    if (position?.toLowerCase() !== "president" && position?.toUpperCase() !== "ADVISER FOR ORG") {
      throw new Error("Only President or Adviser for Org can approve student clearances");
    }

    if (organizationCode !== "YTAB") {
      throw new Error("Only YTAB organization can approve student clearances");
    }

    // Flag gate: filter out flagged students from bulk approval
    console.log("[Bulk Approve] Checking flags for statusIds:", statusIds);
    const { data: flaggedRecords, error: flaggedError } = await supabase
      .from("student_clearance_statuses")
      .select("id")
      .in("id", statusIds)
      .not("flagged_at", "is", null);

    console.log("[Bulk Approve] Flagged records (signatory):", { flaggedRecords, flaggedError });

    const flaggedStatusIds = new Set<number>();
    if (!flaggedError && flaggedRecords) {
      flaggedRecords.forEach((record: any) => flaggedStatusIds.add(record.id));
    }

    // Also check for executive flags
    const { data: executiveFlaggedRecords, error: executiveFlaggedError } = await supabase
      .from("student_clearance_statuses")
      .select("id")
      .in("id", statusIds)
      .not("executive_flagged_at", "is", null);

    console.log("[Bulk Approve] Flagged records (executive):", { executiveFlaggedRecords, executiveFlaggedError });

    if (!executiveFlaggedError && executiveFlaggedRecords) {
      executiveFlaggedRecords.forEach((record: any) => flaggedStatusIds.add(record.id));
    }

    const eligibleStatusIds = statusIds.filter(id => !flaggedStatusIds.has(id));

    console.log("[Bulk Approve] Flagged statusIds:", Array.from(flaggedStatusIds));
    console.log("[Bulk Approve] Eligible statusIds:", eligibleStatusIds);

    if (eligibleStatusIds.length === 0) {
      throw new Error("No students can be approved because all are flagged. Flags must be removed before approval.");
    }

    if (flaggedStatusIds.size > 0) {
      console.log(`[Bulk Approve] Skipping ${flaggedStatusIds.size} flagged students`);
    }

    // Update all eligible students in bulk
    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update({
        executive_board_approved_at: new Date().toISOString(),
        executive_board_approved_by: null, // Executive board members may not have UUID user records
      })
      .in("id", eligibleStatusIds);

    if (updateError) {
      throw new Error(`Failed to bulk approve: ${updateError.message}`);
    }

    revalidatePath("/executive-board/dashboard");

    return {
      message: flaggedStatusIds.size > 0
        ? `Successfully approved ${eligibleStatusIds.length} student clearances. Skipped ${flaggedStatusIds.size} flagged students.`
        : `Successfully approved ${eligibleStatusIds.length} student clearances`
    };
  } catch (error) {
    logServerError("executiveBoard.bulkApproveStudents", error);
    throw error;
  }
}

export async function bulkFlagStudentsByExecutiveBoard(
  statusIds: number[],
  remarks?: string
): Promise<{ message: string }> {
  const session = await getExecutiveBoardSession();

  if (!session) {
    throw new Error("Forbidden: Executive board session required");
  }

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Verify this executive board member is from YTAB organization and is President
    const { data: executiveBoardMember, error: memberError } = await supabase
      .from("executive_board")
      .select("board_member_id, position, organization_id, first_name, last_name")
      .eq("board_member_id", session.boardMemberId)
      .maybeSingle();

    if (memberError || !executiveBoardMember) {
      throw new Error("Executive board member not found");
    }

    // Get organization details separately
    const { data: organization, error: orgError } = await supabase
      .from("organizations")
      .select("organization_code, title")
      .eq("organization_id", executiveBoardMember.organization_id)
      .maybeSingle();

    if (orgError || !organization) {
      throw new Error("Organization not found");
    }

    const position = (executiveBoardMember as any).position;
    const organizationCode = (organization as any).organization_code;
    const organizationTitle = (organization as any).title;
    const flaggerName = `${(executiveBoardMember as any).last_name}, ${(executiveBoardMember as any).first_name}`;

    if (position?.toLowerCase() !== "president" && position?.toUpperCase() !== "ADVISER FOR ORG") {
      throw new Error("Only President or Adviser for Org can flag student clearances");
    }

    if (organizationCode !== "YTAB") {
      throw new Error("Only YTAB organization can flag student clearances");
    }

    // Update all students in bulk
    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update({
        executive_flagged_at: new Date().toISOString(),
        executive_flagged_by: null, // Executive board members may not have UUID user records
        executive_flagged_remarks: remarks || null,
        executive_flagger_position: position,
        executive_flagger_organization: organizationTitle,
        executive_flagger_name: flaggerName,
      })
      .in("id", statusIds);

    if (updateError) {
      throw new Error(`Failed to bulk flag: ${updateError.message}`);
    }

    revalidatePath("/executive-board/dashboard");

    return {
      message: `Successfully flagged ${statusIds.length} student clearances`
    };
  } catch (error) {
    logServerError("executiveBoard.bulkFlagStudents", error);
    throw error;
  }
}

export async function listAssignedStudentsForExecutiveBoard(
  campus: string
): Promise<Array<{
  id: number;
  studentId: string;
  name: string;
  course: string;
  year: string;
  statusId: number;
  approvedAt: string | null;
  remarks: string | null;
  executiveFlaggedAt: string | null;
  executiveFlaggedRemarks: string | null;
}>> {
  const session = await getExecutiveBoardSession();
  
  if (!session) {
    throw new Error("Forbidden: Executive board session required");
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Database is not configured.");
  }

  try {
    // Verify this executive board member is from YTAB organization and is President
    const { data: executiveBoardMember, error: memberError } = await supabase
      .from("executive_board")
      .select("board_member_id, position, organization_id")
      .eq("board_member_id", session.boardMemberId)
      .maybeSingle();

    if (memberError || !executiveBoardMember) {
      throw new Error("Executive board member not found");
    }

    // Get organization code separately
    const { data: organization, error: orgError } = await supabase
      .from("organizations")
      .select("organization_code")
      .eq("organization_id", executiveBoardMember.organization_id)
      .maybeSingle();

    if (orgError || !organization) {
      throw new Error("Organization not found");
    }

    const position = (executiveBoardMember as any).position;
    const organizationCode = (organization as any).organization_code;

    if (position?.toLowerCase() !== "president" && position?.toUpperCase() !== "ADVISER FOR ORG") {
      throw new Error(`Only President or Adviser for Org can view assigned students. Your position: ${position}`);
    }

    if (organizationCode !== "YTAB") {
      throw new Error(`Only YTAB organization can view assigned students. Your organization: ${organizationCode}`);
    }

    // Get all student clearance statuses assigned to this executive board
    const { data: statuses, error: statusesError } = await supabase
      .from("student_clearance_statuses")
      .select(`
        id,
        executive_board_assigned_at,
        executive_board_approved_at,
        executive_board_approval_remarks,
        executive_flagged_at,
        executive_flagged_remarks,
        student_clearances (
          school_id,
          clearances (
            school_year,
            semester,
            clearance_type,
            status
          )
        )
      `)
      .not("executive_board_assigned_at", "is", null);

    if (statusesError) {
      throw new Error(`Failed to fetch assigned students: ${statusesError.message}`);
    }

    if (!statuses || statuses.length === 0) {
      return [];
    }

    // Filter out statuses from closed clearances
    const filteredStatuses = statuses.filter((s: any) => 
      s.student_clearances?.clearances?.status === "open"
    );

    if (filteredStatuses.length === 0) {
      return [];
    }

    // Get student details
    const schoolIds = filteredStatuses.map((s: any) => s.student_clearances?.school_id).filter(Boolean);
    const { data: students, error: studentsError } = await supabase
      .from("students")
      .select("school_id, first_name, last_name, course, year_level")
      .in("school_id", schoolIds);

    if (studentsError) {
      throw new Error(`Failed to fetch student details: ${studentsError.message}`);
    }

    const studentMap = new Map(
      (students ?? []).map((s: any) => [
        s.school_id,
        {
          name: `${s.first_name} ${s.last_name}`,
          course: s.course,
          year: s.year_level,
        },
      ])
    );

    return statuses.map((s: any) => {
      const student = studentMap.get(s.student_clearances?.school_id);
      return {
        id: s.id,
        studentId: String(s.student_clearances?.school_id),
        name: student?.name || "Unknown",
        course: student?.course || "—",
        year: student?.year || "—",
        statusId: s.id,
        approvedAt: s.executive_board_approved_at,
        remarks: s.executive_board_approval_remarks,
        executiveFlaggedAt: s.executive_flagged_at,
        executiveFlaggedRemarks: s.executive_flagged_remarks,
      };
    });
  } catch (error) {
    logServerError("executiveBoard.listAssignedStudents", error);
    throw error;
  }
}
