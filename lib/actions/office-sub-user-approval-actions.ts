"use server";

import { revalidatePath } from "next/cache";
import { getOfficeSubUserSession } from "@/lib/actions/office-sub-user-auth";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logServerError } from "@/lib/logging";
import { z } from "zod";
import bcrypt from "bcrypt";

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

export async function approveStudentClearance(
  data: z.infer<typeof ApproveStudentSchema>
): Promise<{ message: string }> {
  const session = await getOfficeSubUserSession();
  
  if (!session) {
    throw new Error("Forbidden: Office sub-user session required");
  }

  try {
    const validated = ApproveStudentSchema.parse(data);

    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Get current sub-user's position and office
    const { data: subUserData, error: subUserError } = await supabase
      .from("office_sub_users")
      .select("position_id, office_key, campus_id")
      .eq("sub_user_id", session.subUserId)
      .single();

    if (subUserError || !subUserData) {
      throw new Error("Sub-user not found");
    }

    // Get position title for Student Government
    let currentPositionTitle = null;
    if (subUserData.position_id) {
      const { data: positionData } = await supabase
        .from("positions")
        .select("title")
        .eq("position_id", subUserData.position_id)
        .single();
      currentPositionTitle = positionData?.title;
    }

    const isStudentGovernment = subUserData.office_key?.toLowerCase()?.includes("student_government") || subUserData.office_key === "ssg";
    const isPresident = currentPositionTitle === "President";

    // Verify this sub-user is assigned to this student clearance status
    let isAssigned = false;
    let executiveBoardApprovedAt = null;

    // First, check the assignment table (new approach)
    const { data: assignment, error: assignmentError } = await supabase
      .from("student_sub_user_assignments")
      .select("sub_user_id")
      .eq("student_clearance_status_id", validated.statusId)
      .eq("sub_user_id", session.subUserId)
      .maybeSingle();

    if (!assignmentError && assignment) {
      isAssigned = true;
    }

    // If not found in assignment table, check legacy assigned_sub_user_id
    if (!isAssigned) {
      const { data: statusRecord, error: statusError } = await supabase
        .from("student_clearance_statuses")
        .select("assigned_sub_user_id, executive_board_approved_at")
        .eq("id", validated.statusId)
        .maybeSingle();

      if (!statusError && statusRecord) {
        if (statusRecord.assigned_sub_user_id === session.subUserId) {
          isAssigned = true;
        }
        executiveBoardApprovedAt = statusRecord.executive_board_approved_at;
      }
    }

    // Get executive board approval status if not already fetched
    if (executiveBoardApprovedAt === null) {
      const { data: statusRecord } = await supabase
        .from("student_clearance_statuses")
        .select("executive_board_approved_at")
        .eq("id", validated.statusId)
        .maybeSingle();

      executiveBoardApprovedAt = statusRecord?.executive_board_approved_at;
    }

    if (!isAssigned) {
      throw new Error("You are not assigned to this student's clearance");
    }

    // For Student Government President: check if Governor has approved first
    if (isStudentGovernment && isPresident && validated.approved) {
      // Get all sub-user assignments for this student
      const { data: assignments, error: assignmentsError } = await supabase
        .from("student_sub_user_assignments")
        .select(`
          sub_user_id,
          approved_at,
          positions!inner (
            title
          )
        `)
        .eq("student_clearance_status_id", validated.statusId);

      if (assignmentsError) {
        console.error("Error fetching assignments:", assignmentsError);
      }

      // Check if there's a Governor assignment and if they have approved
      if (assignments && assignments.length > 0) {
        const governorAssignment = assignments.find((assignment: any) => 
          assignment.positions?.title === "Governor"
        );

        if (governorAssignment) {
          // Governor exists - check if they have approved
          if (!governorAssignment.approved_at) {
            throw new Error("This student cannot be approved by the President yet. The Governor must approve this student first.");
          }
          // Governor has approved, President can proceed
        }
        // No Governor assignment - President can approve freely
      }
    }

    // Sub-users can approve regardless of executive board status
    // Executive board approval is optional and independent

    // Flag gate: prevent approving students who are flagged by signatory or executive board
    if (validated.approved) {
      const { data: flaggedStatus, error: flaggedError } = await supabase
        .from("student_clearance_statuses")
        .select("flagged_at, executive_flagged_at, flagger_name, executive_flagger_name")
        .eq("id", validated.statusId)
        .single();

      if (!flaggedError && flaggedStatus) {
        if (flaggedStatus.flagged_at || flaggedStatus.executive_flagged_at) {
          const flaggers = [];
          if (flaggedStatus.flagged_at && flaggedStatus.flagger_name) {
            flaggers.push(`Signatory (${flaggedStatus.flagger_name})`);
          }
          if (flaggedStatus.executive_flagged_at && flaggedStatus.executive_flagger_name) {
            flaggers.push(`Executive Board (${flaggedStatus.executive_flagger_name})`);
          }
          throw new Error(
            `This student cannot be approved because they are flagged by: ${flaggers.join(", ")}. The flag must be removed before approval.`
          );
        }
      }
    }

    // For Student Government, update the assignment record
    if (isStudentGovernment) {
      const { error: assignmentUpdateError } = await supabase
        .from("student_sub_user_assignments")
        .update({
          approved_at: validated.approved ? new Date().toISOString() : null,
          approval_remarks: validated.remarks || null,
        })
        .eq("student_clearance_status_id", validated.statusId)
        .eq("sub_user_id", session.subUserId);

      if (assignmentUpdateError) {
        throw new Error(`Failed to update assignment approval: ${assignmentUpdateError.message}`);
      }

      // Also update the main status record for backward compatibility
      const statusUpdateData: any = {
        sub_user_approved_at: validated.approved ? new Date().toISOString() : null,
        sub_user_approved_by: null,
        sub_user_approval_remarks: validated.remarks || null,
      };

      // When revoking approval, also clear the office status
      if (!validated.approved) {
        statusUpdateData.cleared_at = null;
        statusUpdateData.status = 'not_cleared';
      }

      const { error: statusUpdateError } = await supabase
        .from("student_clearance_statuses")
        .update(statusUpdateData)
        .eq("id", validated.statusId);

      if (statusUpdateError) {
        throw new Error(`Failed to update status approval: ${statusUpdateError.message}`);
      }
    } else {
      // Check if this office uses the new assignment system (student_sub_user_assignments)
      const { data: assignmentRecord } = await supabase
        .from("student_sub_user_assignments")
        .select("assignment_id")
        .eq("student_clearance_status_id", validated.statusId)
        .eq("sub_user_id", session.subUserId)
        .maybeSingle();

      console.log("Assignment record found:", assignmentRecord);

      if (assignmentRecord) {
        // Office uses new assignment system - update assignment record
        const { error: assignmentUpdateError } = await supabase
          .from("student_sub_user_assignments")
          .update({
            approved_at: validated.approved ? new Date().toISOString() : null,
            approval_remarks: validated.remarks || null,
          })
          .eq("assignment_id", assignmentRecord.assignment_id);

        if (assignmentUpdateError) {
          throw new Error(`Failed to update assignment approval: ${assignmentUpdateError.message}`);
        }
        console.log("Assignment record updated successfully");
      }

      // Always update the main status record for backward compatibility
      const updateData: any = {
        sub_user_approved_at: validated.approved ? new Date().toISOString() : null,
        sub_user_approved_by: null, // Sub-users may not have UUID user records
        sub_user_approval_remarks: validated.remarks || null,
      };

      // When revoking approval, also clear the office status
      if (!validated.approved) {
        updateData.cleared_at = null;
        updateData.status = 'not_cleared';
      }

      console.log("Updating status record with:", updateData);

      const { error: updateError } = await supabase
        .from("student_clearance_statuses")
        .update(updateData)
        .eq("id", validated.statusId);

      if (updateError) {
        throw new Error(`Failed to update approval: ${updateError.message}`);
      }
      console.log("Status record updated successfully");
    }

    revalidatePath("/office-signatory/dashboard");

    return { 
      message: validated.approved 
        ? "Student clearance approved successfully" 
        : "Student approval revoked successfully" 
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("officeSubUser.approveStudent", error);
    throw error;
  }
}

export async function flagStudentClearance(
  data: z.infer<typeof FlagStudentSchema>
): Promise<{ message: string }> {
  const session = await getOfficeSubUserSession();
  
  if (!session) {
    throw new Error("Forbidden: Office sub-user session required");
  }

  try {
    const validated = FlagStudentSchema.parse(data);

    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Get current sub-user's office and position
    const { data: subUserData, error: subUserError } = await supabase
      .from("office_sub_users")
      .select("office_key, position_id, organization_id, first_name, last_name")
      .eq("sub_user_id", session.subUserId)
      .single();

    if (subUserError || !subUserData) {
      throw new Error("Sub-user not found");
    }

    // Get position title
    let currentPositionTitle = null;
    if (subUserData.position_id) {
      const { data: positionData } = await supabase
        .from("positions")
        .select("title")
        .eq("position_id", subUserData.position_id)
        .single();
      currentPositionTitle = positionData?.title;
    }

    // Get organization title
    let organizationTitle = null;
    if (subUserData.organization_id) {
      const { data: organizationData } = await supabase
        .from("organizations")
        .select("title")
        .eq("organization_id", subUserData.organization_id)
        .single();
      organizationTitle = organizationData?.title;
    }

    // Get flagger name
    const flaggerName = `${subUserData.first_name} ${subUserData.last_name}`;

    const isStudentGovernment = subUserData.office_key?.toLowerCase()?.includes("student_government") || subUserData.office_key === "ssg";

    // Verify this sub-user is assigned to this student clearance status
    let isAssigned = false;

    console.log("[flagStudent] Checking assignment for statusId:", validated.statusId, "subUserId:", session.subUserId, "office:", subUserData.office_key);

    // First, check the assignment table (new approach)
    const { data: assignment, error: assignmentError } = await supabase
      .from("student_sub_user_assignments")
      .select("sub_user_id")
      .eq("student_clearance_status_id", validated.statusId)
      .eq("sub_user_id", session.subUserId)
      .maybeSingle();

    console.log("[flagStudent] Assignment check:", { assignment, assignmentError });

    if (!assignmentError && assignment) {
      isAssigned = true;
    }

    // If not found in assignment table, check legacy assigned_sub_user_id
    if (!isAssigned) {
      const { data: statusRecord, error: statusError } = await supabase
        .from("student_clearance_statuses")
        .select("assigned_sub_user_id")
        .eq("id", validated.statusId)
        .maybeSingle();

      console.log("[flagStudent] Legacy assignment check:", { statusRecord, statusError });

      if (!statusError && statusRecord && statusRecord.assigned_sub_user_id === session.subUserId) {
        isAssigned = true;
      }
    }

    if (!isAssigned) {
      throw new Error("You are not assigned to this student's clearance");
    }

    // Update the flag status
    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update({
        flagged_at: validated.flagged ? new Date().toISOString() : null,
        flagged_by: null, // Sub-users may not have UUID user records
        flagged_remarks: validated.remarks || null,
        flagged_by_type: validated.flagged ? "signatory" : null,
        flagger_position: validated.flagged ? currentPositionTitle : null,
        flagger_organization: validated.flagged ? organizationTitle : null,
        flagger_name: validated.flagged ? flaggerName : null,
      })
      .eq("id", validated.statusId);

    if (updateError) {
      throw new Error(`Failed to update flag: ${updateError.message}`);
    }

    revalidatePath("/office-signatory/dashboard");

    return { 
      message: validated.flagged 
        ? "Student clearance flagged successfully" 
        : "Student flag removed successfully" 
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("officeSubUser.flagStudent", error);
    throw error;
  }
}

const BulkFlagStudentSchema = z.object({
  statusIds: z.array(z.number()),
  flagged: z.boolean(),
  remarks: z.string().optional(),
});

export async function bulkFlagStudents(
  data: z.infer<typeof BulkFlagStudentSchema>
): Promise<{ message: string }> {
  const session = await getOfficeSubUserSession();
  
  if (!session) {
    throw new Error("Forbidden: Office sub-user session required");
  }

  try {
    const validated = BulkFlagStudentSchema.parse(data);

    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Get current sub-user's office and position
    const { data: subUserData, error: subUserError } = await supabase
      .from("office_sub_users")
      .select("office_key, position_id, organization_id, first_name, last_name")
      .eq("sub_user_id", session.subUserId)
      .single();

    if (subUserError || !subUserData) {
      throw new Error("Sub-user not found");
    }

    // Get position title
    let currentPositionTitle = null;
    if (subUserData.position_id) {
      const { data: positionData } = await supabase
        .from("positions")
        .select("title")
        .eq("position_id", subUserData.position_id)
        .single();
      currentPositionTitle = positionData?.title;
    }

    // Get organization title
    let organizationTitle = null;
    if (subUserData.organization_id) {
      const { data: organizationData } = await supabase
        .from("organizations")
        .select("title")
        .eq("organization_id", subUserData.organization_id)
        .single();
      organizationTitle = organizationData?.title;
    }

    // Get flagger name
    const flaggerName = `${subUserData.first_name} ${subUserData.last_name}`;

    const isStudentGovernment = subUserData.office_key?.toLowerCase()?.includes("student_government") || subUserData.office_key === "ssg";

    // Verify all status IDs belong to this sub-user
    let unauthorizedIds: number[] = [];

    if (isStudentGovernment) {
      // For Student Government, check the assignment table
      const { data: assignments, error: assignmentError } = await supabase
        .from("student_sub_user_assignments")
        .select("student_clearance_status_id")
        .in("student_clearance_status_id", validated.statusIds)
        .eq("sub_user_id", session.subUserId);

      if (assignmentError) {
        throw new Error(`Failed to fetch assignments: ${assignmentError.message}`);
      }

      const assignedStatusIds = assignments?.map((a: any) => a.student_clearance_status_id) || [];
      unauthorizedIds = validated.statusIds.filter((id: number) => !assignedStatusIds.includes(id));
    } else {
      // For other offices, check the legacy assigned_sub_user_id
      const { data: statusRecords, error: statusError } = await supabase
        .from("student_clearance_statuses")
        .select("id, assigned_sub_user_id")
        .in("id", validated.statusIds);

      if (statusError) {
        throw new Error(`Failed to fetch student clearance statuses: ${statusError.message}`);
      }

      if (!statusRecords || statusRecords.length === 0) {
        throw new Error("Student clearance statuses not found");
      }

      unauthorizedIds = statusRecords
        .filter((s: any) => s.assigned_sub_user_id !== session.subUserId)
        .map((s: any) => s.id);
    }

    if (unauthorizedIds.length > 0) {
      throw new Error("You are not assigned to some of these students' clearances");
    }

    // Bulk update the flag status
    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update({
        flagged_at: validated.flagged ? new Date().toISOString() : null,
        flagged_by: null,
        flagged_remarks: validated.flagged ? (validated.remarks || null) : null,
        flagged_by_type: validated.flagged ? "signatory" : null,
        flagger_position: validated.flagged ? currentPositionTitle : null,
        flagger_organization: validated.flagged ? organizationTitle : null,
        flagger_name: validated.flagged ? flaggerName : null,
      })
      .in("id", validated.statusIds);

    if (updateError) {
      throw new Error(`Failed to bulk flag: ${updateError.message}`);
    }

    revalidatePath("/office-signatory/dashboard");

    return {
      message: validated.flagged
        ? `Successfully flagged ${validated.statusIds.length} student clearances`
        : `Successfully unflagged ${validated.statusIds.length} student clearances`
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("officeSubUser.bulkFlagStudents", error);
    throw error;
  }
}

const AssignToExecutiveBoardSchema = z.object({
  statusId: z.number(),
  assign: z.boolean(),
  executiveDetails: z.object({
    ismisId: z.string().min(1, "ISMIS ID is required"),
    email: z.string().email("Invalid email format"),
    firstName: z.string().min(1, "First name is required"),
    lastName: z.string().min(1, "Last name is required"),
    middleName: z.string().optional(),
    position: z.string().min(1, "Position is required"),
  }).optional(),
});

const BulkAssignToExecutiveBoardSchema = z.object({
  statusIds: z.array(z.number()),
  assign: z.boolean(),
  executiveDetails: z.object({
    boardMemberId: z.string().min(1, "Executive board member is required"),
  }).optional(),
});

export async function assignToExecutiveBoard(
  data: z.infer<typeof AssignToExecutiveBoardSchema>
): Promise<{ message: string }> {
  const session = await getOfficeSubUserSession();

  if (!session) {
    throw new Error("Forbidden: Office sub-user session required");
  }

  try {
    const validated = AssignToExecutiveBoardSchema.parse(data);

    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Verify this sub-user is assigned to this student clearance status
    const { data: statusRecord, error: statusError } = await supabase
      .from("student_clearance_statuses")
      .select("assigned_sub_user_id, student_clearance_id")
      .eq("id", validated.statusId)
      .single();

    if (statusError) {
      console.error("Error fetching student clearance status:", statusError);
      throw new Error(`Student clearance status not found: ${statusError.message}`);
    }

    if (!statusRecord) {
      throw new Error("Student clearance status not found");
    }

    // Note: We don't check assigned_sub_user_id for Executive Board assignment
    // Sub-users should be able to assign any student to Executive Board

    // Get the organization_id from the session
    const { data: subUser } = await supabase
      .from("office_sub_users")
      .select("organization_id")
      .eq("sub_user_id", session.subUserId)
      .single();

    if (!subUser || !subUser.organization_id) {
      throw new Error("Organization not found for this user");
    }

    // Get student information for email - need to join through student_clearances
    let studentName = "Unknown Student";
    try {
      const { data: studentClearance } = await supabase
        .from("student_clearances")
        .select("student_id")
        .eq("student_clearance_id", statusRecord.student_clearance_id)
        .single();

      if (studentClearance) {
        const { data: student } = await supabase
          .from("students")
          .select("first_name, last_name")
          .eq("school_id", studentClearance.student_id)
          .single();

        if (student) {
          studentName = `${student.first_name} ${student.last_name}`;
        }
      }
    } catch (error) {
      console.error("Error fetching student information for email:", error);
      // Continue without student name - email will still be sent
    }

    let executiveBoardMemberId: number | null = null;

    // If assigning with executive details, create or update the executive board member
    if (validated.assign && validated.executiveDetails) {
      const execDetails = validated.executiveDetails;

      // Check if executive already exists by organization + position
      const { data: existingExecutive } = await supabase
        .from("executive_board")
        .select("board_member_id")
        .eq("position", execDetails.position)
        .eq("organization_id", subUser.organization_id)
        .single();

      if (existingExecutive) {
        // Update existing executive
        const { error: updateError } = await supabase
          .from("executive_board")
          .update({
            ismis_id: execDetails.ismisId,
            email: execDetails.email,
            first_name: execDetails.firstName,
            last_name: execDetails.lastName,
            middle_name: execDetails.middleName || null,
            is_active: true,
          })
          .eq("board_member_id", existingExecutive.board_member_id);

        if (updateError) {
          throw new Error(`Failed to update executive board member: ${updateError.message}`);
        }

        executiveBoardMemberId = existingExecutive.board_member_id;
      } else {
        // Create new executive board member with a default password
        const defaultPassword = "BisuEclearance2024"; // Default password for auto-login
        const hashedPassword = await bcrypt.hash(defaultPassword, 10);

        const { data: newExecutive, error: insertError } = await supabase
          .from("executive_board")
          .insert({
            organization_id: subUser.organization_id,
            ismis_id: execDetails.ismisId,
            email: execDetails.email,
            first_name: execDetails.firstName,
            last_name: execDetails.lastName,
            middle_name: execDetails.middleName || null,
            position: execDetails.position,
            password: hashedPassword,
            is_active: true,
            created_by: session.uid || '',
          })
          .select("board_member_id")
          .single();

        if (insertError || !newExecutive) {
          throw new Error(`Failed to create executive board member: ${insertError?.message}`);
        }

        executiveBoardMemberId = newExecutive.board_member_id;
      }
    }

    // Update the executive board assignment
    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update({
        executive_board_assigned_at: validated.assign ? new Date().toISOString() : null,
        executive_board_assigned_by: null, // Sub-users don't have UUIDs, set to null
        // Reset executive board approval when reassigning
        executive_board_approved_at: null,
        executive_board_approved_by: null,
        executive_board_approval_remarks: null,
      })
      .eq("id", validated.statusId);

    if (updateError) {
      throw new Error(`Failed to update assignment: ${updateError.message}`);
    }

    revalidatePath("/office-signatory/dashboard");

    return {
      message: validated.assign
        ? "Student assigned to Executive Board successfully"
        : "Student unassigned from Executive Board successfully"
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("officeSubUser.assignToExecutiveBoard", error);
    throw error;
  }
}

export async function bulkAssignToExecutiveBoard(
  data: z.infer<typeof BulkAssignToExecutiveBoardSchema>
): Promise<{ message: string }> {
  const session = await getOfficeSubUserSession();

  if (!session) {
    throw new Error("Forbidden: Office sub-user session required");
  }

  try {
    const validated = BulkAssignToExecutiveBoardSchema.parse(data);

    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Get the organization_id from the session
    const { data: subUser } = await supabase
      .from("office_sub_users")
      .select("organization_id")
      .eq("sub_user_id", session.subUserId)
      .single();

    if (!subUser || !subUser.organization_id) {
      throw new Error("Organization not found for this user");
    }

    let executiveBoardMemberId: number | null = null;

    // If assigning with executive details, use the selected board member ID
    if (validated.assign && validated.executiveDetails) {
      const execDetails = validated.executiveDetails;
      executiveBoardMemberId = parseInt(execDetails.boardMemberId);
    }

    // Bulk update the executive board assignment for all students
    const { error: updateError } = await supabase
      .from("student_clearance_statuses")
      .update({
        executive_board_assigned_at: validated.assign ? new Date().toISOString() : null,
        executive_board_assigned_by: null,
        executive_board_approved_at: null,
        executive_board_approved_by: null,
        executive_board_approval_remarks: null,
      })
      .in("id", validated.statusIds);

    if (updateError) {
      throw new Error(`Failed to update assignments: ${updateError.message}`);
    }

    revalidatePath("/office-signatory/dashboard");

    return {
      message: validated.assign
        ? `${validated.statusIds.length} student(s) assigned to Executive Board successfully`
        : `${validated.statusIds.length} student(s) unassigned from Executive Board successfully`
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("officeSubUser.bulkAssignToExecutiveBoard", error);
    throw error;
  }
}

export async function listAssignedStudents(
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
  executiveBoardAssignedAt: string | null;
  executiveBoardApprovedAt: string | null;
  executiveBoardApprovalRemarks: string | null;
  assignmentId: number | null;
  flaggedAt: string | null;
  flaggedRemarks: string | null;
  executiveFlaggedAt: string | null;
}>> {
  const session = await getOfficeSubUserSession();

  if (!session) {
    throw new Error("Forbidden: Office sub-user session required");
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Database is not configured.");
  }

  try {
    // Check if this is student_government office (multi-level assignments)
    const isStudentGov = session.office?.toLowerCase()?.includes("student_government") || session.office === "ssg";

    let statuses: any[] = [];

    if (isStudentGov) {
      // For student_government: fetch from student_sub_user_assignments
      const { data: assignments, error: assignmentsError } = await supabase
        .from("student_sub_user_assignments")
        .select(`
          assignment_id,
          student_clearance_status_id,
          approved_at,
          approval_remarks,
          student_clearance_statuses (
            id,
            executive_board_assigned_at,
            executive_board_approved_at,
            executive_board_approval_remarks,
            flagged_at,
            flagged_remarks,
            executive_flagged_at,
            student_clearances (
              school_id,
              clearances (
                school_year,
                semester,
                clearance_type,
                status
              )
            )
          )
        `)
        .eq("sub_user_id", session.subUserId);

      if (assignmentsError) {
        throw new Error(`Failed to fetch assigned students: ${assignmentsError.message}`);
      }

      console.log("Total assignments found for sub-user:", assignments?.length);
      console.log("Assignments with clearance status:", assignments?.map((a: any) => ({
        clearanceStatus: a.student_clearance_statuses?.student_clearances?.clearances?.status,
        studentId: a.student_clearance_statuses?.student_clearances?.school_id,
        assignmentId: a.assignment_id,
        studentClearanceStatusId: a.student_clearance_status_id
      })));

      if (!assignments || assignments.length === 0) {
        console.log("No assignments found, returning empty array");
        return [];
      }

      // Filter out assignments from closed clearances
      const filteredAssignments = assignments.filter((a: any) => 
        a.student_clearance_statuses?.student_clearances?.clearances?.status === "open"
      );

      console.log("Filtered assignments (open clearances only):", filteredAssignments.length);

      if (filteredAssignments.length === 0) {
        console.log("No assignments for open clearances, returning empty array");
        return [];
      }

      // Map assignments to statuses format
      statuses = filteredAssignments.map((a: any) => ({
        id: a.student_clearance_statuses.id,
        assignment_id: a.assignment_id,
        sub_user_approved_at: a.approved_at,
        sub_user_approval_remarks: a.approval_remarks,
        executive_board_assigned_at: a.student_clearance_statuses.executive_board_assigned_at,
        executive_board_approved_at: a.student_clearance_statuses.executive_board_approved_at,
        executive_board_approval_remarks: a.student_clearance_statuses.executive_board_approval_remarks,
        flagged_at: a.student_clearance_statuses.flagged_at,
        flagged_remarks: a.student_clearance_statuses.flagged_remarks,
        executive_flagged_at: a.student_clearance_statuses.executive_flagged_at,
        student_clearances: a.student_clearance_statuses.student_clearances,
      }));
    } else {
      // For other offices: fetch from student_sub_user_assignments (new approach) AND student_clearance_statuses (legacy)
      // First, fetch from student_sub_user_assignments
      const { data: assignments, error: assignmentsError } = await supabase
        .from("student_sub_user_assignments")
        .select(`
          assignment_id,
          student_clearance_status_id,
          approved_at,
          approval_remarks,
          student_clearance_statuses (
            id,
            executive_board_assigned_at,
            executive_board_approved_at,
            executive_board_approval_remarks,
            flagged_at,
            flagged_remarks,
            executive_flagged_at,
            student_clearances (
              school_id,
              clearances (
                school_year,
                semester,
                clearance_type,
                status
              )
            )
          )
        `)
        .eq("sub_user_id", session.subUserId);

      if (assignmentsError) {
        throw new Error(`Failed to fetch assigned students: ${assignmentsError.message}`);
      }

      if (assignments && assignments.length > 0) {
        // Filter out assignments from closed clearances
        const filteredAssignments = assignments.filter((a: any) => 
          a.student_clearance_statuses?.student_clearances?.clearances?.status === "open"
        );

        if (filteredAssignments.length > 0) {
          // Map assignments to statuses format
          statuses = filteredAssignments.map((a: any) => ({
            id: a.student_clearance_statuses.id,
            assignment_id: a.assignment_id,
            sub_user_approved_at: a.approved_at,
            sub_user_approval_remarks: a.approval_remarks,
            executive_board_assigned_at: a.student_clearance_statuses.executive_board_assigned_at,
            executive_board_approved_at: a.student_clearance_statuses.executive_board_approved_at,
            executive_board_approval_remarks: a.student_clearance_statuses.executive_board_approval_remarks,
            flagged_at: a.student_clearance_statuses.flagged_at,
            flagged_remarks: a.student_clearance_statuses.flagged_remarks,
            executive_flagged_at: a.student_clearance_statuses.executive_flagged_at,
            student_clearances: a.student_clearance_statuses.student_clearances,
          }));
        }
      } else {
        // Fallback to legacy student_clearance_statuses
        const { data: legacyStatuses, error: statusesError } = await supabase
          .from("student_clearance_statuses")
          .select(`
            id,
            assigned_sub_user_id,
            sub_user_approved_at,
            sub_user_approval_remarks,
            executive_board_assigned_at,
            executive_board_approved_at,
            executive_board_approval_remarks,
            flagged_at,
            flagged_remarks,
            executive_flagged_at,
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
          .eq("assigned_sub_user_id", session.subUserId);

        if (statusesError) {
          throw new Error(`Failed to fetch assigned students: ${statusesError.message}`);
        }

        if (!legacyStatuses || legacyStatuses.length === 0) {
          return [];
        }

        // Filter out statuses from closed clearances
        const filteredLegacyStatuses = legacyStatuses.filter((s: any) => 
          s.student_clearances?.clearances?.status === "open"
        );

        if (filteredLegacyStatuses.length === 0) {
          return [];
        }

        statuses = filteredLegacyStatuses.map((s: any) => ({
          ...s,
          assignment_id: null,
        }));
      }
    }

    // Get student details
    const schoolIds = statuses.map((s: any) => s.student_clearances?.school_id).filter(Boolean);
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
        approvedAt: s.sub_user_approved_at,
        remarks: s.sub_user_approval_remarks,
        executiveBoardAssignedAt: s.executive_board_assigned_at,
        executiveBoardApprovedAt: s.executive_board_approved_at,
        executiveBoardApprovalRemarks: s.executive_board_approval_remarks,
        assignmentId: s.assignment_id,
        flaggedAt: s.flagged_at,
        flaggedRemarks: s.flagged_remarks,
        executiveFlaggedAt: s.executive_flagged_at,
      };
    });
  } catch (error) {
    logServerError("officeSubUser.listAssignedStudents", error);
    throw error;
  }
}

export async function getOfficeSubUserAssignment(
  officeId: number,
  schoolYear?: string,
  semester?: string
): Promise<{
  assignedSubUserId: number | null;
  subUserName: string | null;
  subUserOrganization: string | null;
  subUserOrganizationId: number | null;
  subUserApprovedAt: string | null;
  subUserApprovalRemarks: string | null;
  subUserAssignedAt: string | null;
  executiveBoardAssignedAt: string | null;
  executiveBoardApprovedAt: string | null;
  executiveBoardApprovalRemarks: string | null;
} | null> {
  const session = await getSession();
  if (!session) {
    throw new Error("Not authenticated");
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Database is not configured.");
  }

  console.log("getOfficeSubUserAssignment called with:", { officeId, schoolYear, semester, userId: session.userId });

  try {
    // First, get the student_clearance_status_id for this office and student
    let statusQuery = supabase
      .from("student_clearance_statuses")
      .select(`
        id,
        assigned_sub_user_id,
        sub_user_approved_at,
        sub_user_approval_remarks,
        executive_board_assigned_at,
        executive_board_approved_at,
        executive_board_approval_remarks,
        office_sub_users (
          sub_user_id,
          first_name,
          last_name,
          organization_id,
          organizations (organization_code)
        ),
        student_clearances!inner (
          school_id,
          clearances!inner (
            school_year,
            semester
          )
        )
      `)
      .eq("office_id", officeId)
      .eq("student_clearances.school_id", session.userId);

    // Filter by school year and semester if provided
    if (schoolYear && semester) {
      statusQuery = statusQuery.eq("student_clearances.clearances.school_year", schoolYear)
                      .eq("student_clearances.clearances.semester", semester);
    }

    const { data: status, error: statusError } = await statusQuery.maybeSingle();

    console.log("Status query result:", { status, error: statusError });

    if (statusError) {
      throw new Error(`Failed to fetch status: ${statusError.message}`);
    }

    if (!status) {
      return null;
    }

    // Check for legacy assignment (assigned_sub_user_id field)
    if (status.assigned_sub_user_id) {
      const subUser = (status as any).office_sub_users?.[0];
      const organization = subUser?.organizations?.[0];

      console.log("Legacy assignment found:", {
        assignedSubUserId: status.assigned_sub_user_id,
        subUser,
        organization,
      });

      return {
        assignedSubUserId: status.assigned_sub_user_id,
        subUserName: subUser ? `${subUser.first_name} ${subUser.last_name}` : null,
        subUserOrganization: organization?.organization_code || null,
        subUserOrganizationId: subUser?.organization_id || null,
        subUserApprovedAt: status.sub_user_approved_at,
        subUserApprovalRemarks: status.sub_user_approval_remarks,
        subUserAssignedAt: null, // Will be added after migration
        executiveBoardAssignedAt: status.executive_board_assigned_at,
        executiveBoardApprovedAt: status.executive_board_approved_at,
        executiveBoardApprovalRemarks: status.executive_board_approval_remarks,
      };
    }

    // Check for new assignment (student_sub_user_assignments table)
    const { data: assignments, error: assignmentsError } = await supabase
      .from("student_sub_user_assignments")
      .select(`
        assignment_id,
        sub_user_id,
        assigned_at,
        approved_at,
        approval_remarks,
        office_sub_users (
          sub_user_id,
          first_name,
          last_name,
          organization_id,
          organizations (organization_code)
        )
      `)
      .eq("student_clearance_status_id", status.id);

    if (assignmentsError) {
      throw new Error(`Failed to fetch assignments: ${assignmentsError.message}`);
    }

    if (!assignments || assignments.length === 0) {
      // No assignments found in new table, return null
      return null;
    }

    // Get the first assignment (for now, assuming single assignment)
    const assignment = assignments[0];
    const subUser = (assignment as any).office_sub_users?.[0];
    const organization = subUser?.organizations?.[0];

    return {
      assignedSubUserId: assignment.sub_user_id,
      subUserName: subUser ? `${subUser.first_name} ${subUser.last_name}` : null,
      subUserOrganization: organization?.organization_code || null,
      subUserOrganizationId: subUser?.organization_id || null,
      subUserApprovedAt: assignment.approved_at,
      subUserApprovalRemarks: assignment.approval_remarks,
      subUserAssignedAt: assignment.assigned_at,
      executiveBoardAssignedAt: status.executive_board_assigned_at,
      executiveBoardApprovedAt: status.executive_board_approved_at,
      executiveBoardApprovalRemarks: status.executive_board_approval_remarks,
    };
  } catch (error) {
    logServerError("officeSubUser.getAssignment", error);
    throw error;
  }
}
