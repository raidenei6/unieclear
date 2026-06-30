"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getOfficeSubUserSession } from "@/lib/actions/office-sub-user-auth";
import { ROLES } from "@/lib/constants";

export async function approveStudentBySubUser(
  assignmentId: number,
  remarks?: string
): Promise<{ message: string }> {
  const session = await getOfficeSubUserSession();

  if (!session) {
    throw new Error("Forbidden: Only office sub-users can approve students");
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  try {
    // Get the assignment record
    const { data: assignment, error: assignmentError } = await supabase
      .from("student_sub_user_assignments")
      .select("assignment_id, student_clearance_status_id, sub_user_id, position_id, approval_order, approved_at")
      .eq("assignment_id", assignmentId)
      .single();

    if (assignmentError || !assignment) {
      throw new Error(`Failed to find assignment: ${assignmentError?.message}`);
    }

    // Check if already approved
    if (assignment.approved_at) {
      throw new Error("This assignment has already been approved");
    }

    // Get the sub-user's email from session to verify ownership
    const { data: subUser, error: subUserError } = await supabase
      .from("office_sub_users")
      .select("sub_user_id, email")
      .eq("sub_user_id", assignment.sub_user_id)
      .single();

    if (subUserError || !subUser) {
      throw new Error("Sub-user not found");
    }

    // Verify the current user is the assigned sub-user
    if (subUser.email !== session.email) {
      throw new Error("You can only approve students assigned to you");
    }

    // Get all assignments for this student to check approval order
    const { data: allAssignments, error: allAssignmentsError } = await supabase
      .from("student_sub_user_assignments")
      .select("assignment_id, approval_order, approved_at")
      .eq("student_clearance_status_id", assignment.student_clearance_status_id)
      .order("approval_order", { ascending: true });

    if (allAssignmentsError) {
      throw new Error(`Failed to fetch assignments: ${allAssignmentsError.message}`);
    }

    // Check if all previous approval orders have been approved
    const currentOrder = assignment.approval_order;
    const previousAssignments = allAssignments?.filter((a: any) => a.approval_order < currentOrder) || [];
    const hasUnapprovedPrevious = previousAssignments.some((a: any) => !a.approved_at);

    if (hasUnapprovedPrevious) {
      throw new Error("Cannot approve: previous approvers must approve first");
    }

    // Update the assignment with approval
    const { error: updateError } = await supabase
      .from("student_sub_user_assignments")
      .update({
        approved_at: new Date().toISOString(),
        approved_by: session.uid,
        approval_remarks: remarks || null,
      })
      .eq("assignment_id", assignmentId);

    if (updateError) {
      throw new Error(`Failed to approve: ${updateError.message}`);
    }

    // Check if this is the last assignment to approve
    const totalAssignments = allAssignments?.length || 0;
    const approvedCount = allAssignments?.filter((a: any) => a.approved_at).length || 0;

    // If all assignments are now approved, update the legacy fields in student_clearance_statuses
    if (approvedCount + 1 >= totalAssignments) {
      const { error: statusUpdateError } = await supabase
        .from("student_clearance_statuses")
        .update({
          sub_user_approved_at: new Date().toISOString(),
          sub_user_approved_by: session.uid,
          sub_user_approval_remarks: remarks || null,
        })
        .eq("id", assignment.student_clearance_status_id);

      if (statusUpdateError) {
        throw new Error(`Failed to update status: ${statusUpdateError.message}`);
      }
    }

    return { message: "Student approved successfully" };
  } catch (error) {
    console.error("Sub-user approval error:", error);
    throw error;
  }
}

export async function rejectStudentBySubUser(
  assignmentId: number,
  remarks: string
): Promise<{ message: string }> {
  const session = await getSession();

  if (!session || session.role !== ROLES.OFFICE) {
    throw new Error("Forbidden: Only office sub-users can reject students");
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  try {
    // Get the assignment record
    const { data: assignment, error: assignmentError } = await supabase
      .from("student_sub_user_assignments")
      .select("assignment_id, student_clearance_status_id, sub_user_id")
      .eq("assignment_id", assignmentId)
      .single();

    if (assignmentError || !assignment) {
      throw new Error(`Failed to find assignment: ${assignmentError?.message}`);
    }

    // Get the sub-user's email from session to verify ownership
    const { data: subUser, error: subUserError } = await supabase
      .from("office_sub_users")
      .select("sub_user_id, email")
      .eq("sub_user_id", assignment.sub_user_id)
      .single();

    if (subUserError || !subUser) {
      throw new Error("Sub-user not found");
    }

    // Verify the current user is the assigned sub-user
    if (subUser.email !== session.email) {
      throw new Error("You can only reject students assigned to you");
    }

    // Update the assignment with rejection (store in approval_remarks with "REJECTED:" prefix)
    const { error: updateError } = await supabase
      .from("student_sub_user_assignments")
      .update({
        approved_at: new Date().toISOString(), // Set approved_at to track when rejection happened
        approved_by: session.uid,
        approval_remarks: `REJECTED: ${remarks}`,
      })
      .eq("assignment_id", assignmentId);

    if (updateError) {
      throw new Error(`Failed to reject: ${updateError.message}`);
    }

    return { message: "Student rejected successfully" };
  } catch (error) {
    console.error("Sub-user rejection error:", error);
    throw error;
  }
}
