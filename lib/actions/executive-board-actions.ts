"use server";

import { revalidatePath } from "next/cache";
import { getOfficeSubUserSession } from "@/lib/actions/office-sub-user-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logServerError } from "@/lib/logging";
import { z } from "zod";
import bcrypt from "bcrypt";

const CreateExecutiveBoardMemberSchema = z.object({
  position: z.string().min(1, "Position is required"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  middleName: z.string().optional(),
  email: z.string().email("Invalid email format"),
  ismisId: z.string().min(1, "ISMIS ID is required"),
  password: z.string().min(8, "Password must be at least 8 characters").max(20, "Password must be at most 20 characters"),
  organizationId: z.string().optional(),
  departmentId: z.string().optional(),
});

const UpdateExecutiveBoardMemberSchema = z.object({
  position: z.string().min(1, "Position is required"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  middleName: z.string().optional(),
  email: z.string().email("Invalid email format"),
  ismisId: z.string().min(1, "ISMIS ID is required"),
  password: z.string().optional(),
  organizationId: z.string().optional(),
  departmentId: z.string().optional(),
});

export async function createExecutiveBoardMember(
  data: z.infer<typeof CreateExecutiveBoardMemberSchema>
): Promise<{ message: string }> {
  const session = await getOfficeSubUserSession();
  
  if (!session) {
    throw new Error("Forbidden: Office sub-user session required");
  }

  try {
    const validated = CreateExecutiveBoardMemberSchema.parse(data);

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

    // Hash the password
    const hashedPassword = await bcrypt.hash(validated.password, 10);

    // Insert into executive_board table
    const insertData: any = {
      organization_id: subUser.organization_id,
      position: validated.position,
      first_name: validated.firstName,
      last_name: validated.lastName,
      middle_name: validated.middleName || null,
      email: validated.email,
      ismis_id: validated.ismisId,
      password: hashedPassword,
      created_by: session.uid || '',
    };

    // Add organization_id if provided (overrides the session organization)
    if (validated.organizationId && validated.organizationId.trim()) {
      insertData.organization_id = parseInt(validated.organizationId);
    }

    // Add department_id if provided
    if (validated.departmentId && validated.departmentId.trim()) {
      insertData.department_id = parseInt(validated.departmentId);
    }

    console.log("Creating executive board member with data:", insertData);

    const { error: insertError } = await supabase
      .from("executive_board")
      .insert(insertData);

    if (insertError) {
      throw new Error(`Failed to create executive board member: ${insertError.message}`);
    }

    revalidatePath("/office-signatory/executive-board");

    return { message: "Executive board member created successfully." };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("executiveBoard.createMember", error);
    throw error;
  }
}

export async function updateExecutiveBoardMember(
  boardMemberId: number,
  data: z.infer<typeof UpdateExecutiveBoardMemberSchema>
): Promise<{ message: string }> {
  const session = await getOfficeSubUserSession();

  if (!session) {
    throw new Error("Forbidden: Office sub-user session required");
  }

  try {
    const validated = UpdateExecutiveBoardMemberSchema.parse(data);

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

    // Build update object
    const updateData: any = {
      position: validated.position,
      first_name: validated.firstName,
      last_name: validated.lastName,
      middle_name: validated.middleName || null,
      email: validated.email,
      ismis_id: validated.ismisId,
    };

    // Only update password if provided
    if (validated.password && validated.password.trim()) {
      const hashedPassword = await bcrypt.hash(validated.password, 10);
      updateData.password = hashedPassword;
    }

    // Add organization_id if provided
    if (validated.organizationId && validated.organizationId.trim()) {
      updateData.organization_id = parseInt(validated.organizationId);
    }

    // Add department_id if provided
    if (validated.departmentId && validated.departmentId.trim()) {
      updateData.department_id = parseInt(validated.departmentId);
    }

    // Update executive_board table
    const { error: updateError } = await supabase
      .from("executive_board")
      .update(updateData)
      .eq("board_member_id", boardMemberId)
      .eq("organization_id", subUser.organization_id);

    if (updateError) {
      throw new Error(`Failed to update executive board member: ${updateError.message}`);
    }

    revalidatePath("/office-signatory/executive-board");

    return { message: "Executive board member updated successfully." };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("executiveBoard.updateMember", error);
    throw error;
  }
}

export async function deleteExecutiveBoardMember(boardMemberId: number): Promise<{ message: string }> {
  const session = await getOfficeSubUserSession();

  if (!session) {
    throw new Error("Forbidden: Office sub-user session required");
  }

  try {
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

    // Delete from executive_board table
    const { error: deleteError } = await supabase
      .from("executive_board")
      .delete()
      .eq("board_member_id", boardMemberId)
      .eq("organization_id", subUser.organization_id);

    if (deleteError) {
      throw new Error(`Failed to delete executive board member: ${deleteError.message}`);
    }

    revalidatePath("/office-signatory/executive-board");

    return { message: "Executive board member deleted successfully." };
  } catch (error) {
    logServerError("executiveBoard.deleteMember", error);
    throw error;
  }
}
