"use server";

import { revalidatePath } from "next/cache";
import { getExecutiveBoardSession } from "@/lib/actions/executive-board-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logServerError } from "@/lib/logging";
import { z } from "zod";

const CreateRequirementSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
});

const UpdateRequirementSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  isActive: z.boolean().optional(),
});

export async function createExecutiveBoardRequirement(
  data: z.infer<typeof CreateRequirementSchema>
): Promise<{ message: string }> {
  const session = await getExecutiveBoardSession();

  if (!session) {
    throw new Error("Forbidden: Executive board session required");
  }

  try {
    const validated = CreateRequirementSchema.parse(data);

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
      throw new Error("Only President or Adviser for Org can create requirements");
    }

    if (organizationCode !== "YTAB") {
      throw new Error("Only YTAB organization can create requirements");
    }

    // Create the requirement
    const { error: insertError } = await supabase
      .from("executive_board_requirements")
      .insert({
        title: validated.title,
        description: validated.description || null,
        created_by: null, // Executive board members may not have UUID user records
        organization_id: executiveBoardMember.organization_id,
      });

    if (insertError) {
      throw new Error(`Failed to create requirement: ${insertError.message}`);
    }

    revalidatePath("/executive-board/requirements");

    return {
      message: "Requirement created successfully"
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("executiveBoard.createRequirement", error);
    throw error;
  }
}

export async function updateExecutiveBoardRequirement(
  data: z.infer<typeof UpdateRequirementSchema>
): Promise<{ message: string }> {
  const session = await getExecutiveBoardSession();

  if (!session) {
    throw new Error("Forbidden: Executive board session required");
  }

  try {
    const validated = UpdateRequirementSchema.parse(data);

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
      throw new Error("Only President or Adviser for Org can update requirements");
    }

    if (organizationCode !== "YTAB") {
      throw new Error("Only YTAB organization can update requirements");
    }

    // Update the requirement
    const { error: updateError } = await supabase
      .from("executive_board_requirements")
      .update({
        title: validated.title,
        description: validated.description || null,
        is_active: validated.isActive !== undefined ? validated.isActive : undefined,
      })
      .eq("id", validated.id);

    if (updateError) {
      throw new Error(`Failed to update requirement: ${updateError.message}`);
    }

    revalidatePath("/executive-board/requirements");

    return {
      message: "Requirement updated successfully"
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("executiveBoard.updateRequirement", error);
    throw error;
  }
}

export async function deleteExecutiveBoardRequirement(
  id: number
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
      throw new Error("Only President or Adviser for Org can delete requirements");
    }

    if (organizationCode !== "YTAB") {
      throw new Error("Only YTAB organization can delete requirements");
    }

    // Delete the requirement
    const { error: deleteError } = await supabase
      .from("executive_board_requirements")
      .delete()
      .eq("id", id);

    if (deleteError) {
      throw new Error(`Failed to delete requirement: ${deleteError.message}`);
    }

    revalidatePath("/executive-board/requirements");

    return {
      message: "Requirement deleted successfully"
    };
  } catch (error) {
    logServerError("executiveBoard.deleteRequirement", error);
    throw error;
  }
}

export async function listExecutiveBoardRequirements(): Promise<Array<{
  id: number;
  title: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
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
      throw new Error("Only President or Adviser for Org can view requirements");
    }

    if (organizationCode !== "YTAB") {
      throw new Error("Only YTAB organization can view requirements");
    }

    // Get all requirements for this organization
    const { data: requirements, error: requirementsError } = await supabase
      .from("executive_board_requirements")
      .select("*")
      .eq("organization_id", executiveBoardMember.organization_id)
      .order("created_at", { ascending: false });

    if (requirementsError) {
      throw new Error(`Failed to fetch requirements: ${requirementsError.message}`);
    }

    return (requirements ?? []).map((r: any) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      isActive: r.is_active,
    }));
  } catch (error) {
    logServerError("executiveBoard.listRequirements", error);
    throw error;
  }
}

export async function getActiveExecutiveBoardRequirements(organizationId?: number): Promise<Array<{
  id: number;
  title: string;
  description: string | null;
  createdAt: string;
}>> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Database is not configured.");
  }

  try {
    // Get active requirements filtered by organization if provided
    let query = supabase
      .from("executive_board_requirements")
      .select("id, title, description, created_at")
      .eq("is_active", true);

    if (organizationId) {
      query = query.eq("organization_id", organizationId);
    }

    const { data: requirements, error: requirementsError } = await query
      .order("created_at", { ascending: false });

    if (requirementsError) {
      throw new Error(`Failed to fetch requirements: ${requirementsError.message}`);
    }

    return (requirements ?? []).map((r: any) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      createdAt: r.created_at,
    }));
  } catch (error) {
    logServerError("executiveBoard.getActiveRequirements", error);
    throw error;
  }
}
