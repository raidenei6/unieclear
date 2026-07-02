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

    // Update the executive board approval status
    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update({
        executive_board_approved_at: validated.approved ? new Date().toISOString() : null,
        executive_board_approved_by: validated.approved ? null : null, // Executive board members may not have UUID user records
        executive_board_approval_remarks: validated.remarks || null,
      })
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
      throw new Error("Only President or Adviser for Org can flag student clearances");
    }

    if (organizationCode !== "YTAB") {
      throw new Error("Only YTAB organization can flag student clearances");
    }

    // Update the flag status
    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update({
        executive_board_flagged_at: validated.flagged ? new Date().toISOString() : null,
        executive_board_flagged_by: null, // Executive board members may not have UUID user records
        executive_board_flagged_remarks: validated.remarks || null,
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

    // Update all students in bulk
    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update({
        executive_board_approved_at: new Date().toISOString(),
        executive_board_approved_by: null, // Executive board members may not have UUID user records
      })
      .in("id", statusIds);

    if (updateError) {
      throw new Error(`Failed to bulk approve: ${updateError.message}`);
    }

    revalidatePath("/executive-board/dashboard");

    return {
      message: `Successfully approved ${statusIds.length} student clearances`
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
      throw new Error("Only President or Adviser for Org can flag student clearances");
    }

    if (organizationCode !== "YTAB") {
      throw new Error("Only YTAB organization can flag student clearances");
    }

    // Update all students in bulk
    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update({
        executive_board_flagged_at: new Date().toISOString(),
        executive_board_flagged_by: null, // Executive board members may not have UUID user records
        executive_board_flagged_remarks: remarks || null,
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
  flaggedAt: string | null;
  flaggedRemarks: string | null;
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
        flagged_at,
        flagged_remarks,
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
        flaggedAt: s.flagged_at,
        flaggedRemarks: s.flagged_remarks,
      };
    });
  } catch (error) {
    logServerError("executiveBoard.listAssignedStudents", error);
    throw error;
  }
}
