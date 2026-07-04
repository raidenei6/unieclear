"use server";

import { revalidatePath } from "next/cache";
import { getOfficeSubUserSession } from "@/lib/actions/office-sub-user-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logServerError } from "@/lib/logging";
import { z } from "zod";

const CreateOfficeRequirementSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
});

const UpdateOfficeRequirementSchema = z.object({
  requirementId: z.number().int().positive(),
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
});

export async function createOfficeRequirement(
  data: z.infer<typeof CreateOfficeRequirementSchema>
): Promise<{ message: string }> {
  const session = await getOfficeSubUserSession();

  if (!session) {
    throw new Error("Forbidden: Office sub-user session required");
  }

  try {
    const validated = CreateOfficeRequirementSchema.parse(data);

    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Get campus_id from session
    const { data: campusData, error: campusError } = await supabase
      .from("campuses")
      .select("id")
      .eq("name", session.campus)
      .maybeSingle();

    if (campusError || !campusData) {
      throw new Error("Campus not found");
    }

    // Get office name from offices table
    const { data: officeData, error: officeError } = await supabase
      .from("offices")
      .select("title")
      .eq("campus_id", campusData.id)
      .eq("office_key", session.office)
      .maybeSingle();

    if (officeError || !officeData) {
      throw new Error("Office not found");
    }

    // Create the requirement using the office_requirements table
    const { error: insertError } = await supabase
      .from("office_requirements")
      .insert({
        title: validated.title,
        description: validated.description || "",
        campus_id: campusData.id,
        office_key: session.office,
        office_name: officeData.title,
        created_by: null,
        created_by_position: session.position || null,
        created_by_organization: session.organization || null,
        created_by_name: session.name || null,
      });

    if (insertError) {
      throw new Error(`Failed to create requirement: ${insertError.message}`);
    }

    revalidatePath("/office-signatory/requirements");

    return {
      message: "Requirement created successfully"
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("office.createOfficeRequirement", error);
    throw error;
  }
}

export async function updateOfficeRequirement(
  data: z.infer<typeof UpdateOfficeRequirementSchema>
): Promise<{ message: string }> {
  const session = await getOfficeSubUserSession();

  if (!session) {
    throw new Error("Forbidden: Office sub-user session required");
  }

  try {
    const validated = UpdateOfficeRequirementSchema.parse(data);

    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Get campus_id from session
    const { data: campusData, error: campusError } = await supabase
      .from("campuses")
      .select("id")
      .eq("name", session.campus)
      .maybeSingle();

    if (campusError || !campusData) {
      throw new Error("Campus not found");
    }

    // Update the requirement
    const { error: updateError } = await supabase
      .from("office_requirements")
      .update({
        title: validated.title,
        description: validated.description || "",
      })
      .eq("requirement_id", validated.requirementId)
      .eq("campus_id", campusData.id)
      .eq("office_key", session.office);

    if (updateError) {
      throw new Error(`Failed to update requirement: ${updateError.message}`);
    }

    revalidatePath("/office-signatory/requirements");

    return {
      message: "Requirement updated successfully"
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("office.updateOfficeRequirement", error);
    throw error;
  }
}

export async function deleteOfficeRequirement(
  requirementId: number
): Promise<{ message: string }> {
  const session = await getOfficeSubUserSession();

  if (!session) {
    throw new Error("Forbidden: Office sub-user session required");
  }

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Get campus_id from session
    const { data: campusData, error: campusError } = await supabase
      .from("campuses")
      .select("id")
      .eq("name", session.campus)
      .maybeSingle();

    if (campusError || !campusData) {
      throw new Error("Campus not found");
    }

    // Delete the requirement
    const { error: deleteError } = await supabase
      .from("office_requirements")
      .delete()
      .eq("requirement_id", requirementId)
      .eq("campus_id", campusData.id)
      .eq("office_key", session.office);

    if (deleteError) {
      throw new Error(`Failed to delete requirement: ${deleteError.message}`);
    }

    revalidatePath("/office-signatory/requirements");

    return {
      message: "Requirement deleted successfully"
    };
  } catch (error) {
    logServerError("office.deleteOfficeRequirement", error);
    throw error;
  }
}

export async function listOfficeRequirements(): Promise<Array<{
  id: number;
  title: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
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
    // Get campus_id from session
    const { data: campusData, error: campusError } = await supabase
      .from("campuses")
      .select("id")
      .eq("name", session.campus)
      .maybeSingle();

    if (campusError || !campusData) {
      throw new Error("Campus not found");
    }

    // Get all requirements for this office
    const { data: requirements, error: requirementsError } = await supabase
      .from("office_requirements")
      .select("*")
      .eq("campus_id", campusData.id)
      .eq("office_key", session.office)
      .order("created_at", { ascending: false });

    if (requirementsError) {
      throw new Error(`Failed to fetch requirements: ${requirementsError.message}`);
    }

    return (requirements ?? []).map((r: any) => ({
      id: r.requirement_id,
      title: r.title,
      description: r.description,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  } catch (error) {
    logServerError("office.listOfficeRequirements", error);
    throw error;
  }
}

export async function getActiveOfficeRequirementsByOfficeKey(officeKey: string): Promise<Array<{
  id: number;
  title: string;
  description: string | null;
  createdAt: string;
  createdByPosition: string | null;
  createdByOrganization: string | null;
  createdByName: string | null;
}>> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Database is not configured.");
  }

  try {
    const { data: requirements, error: requirementsError } = await supabase
      .from("office_requirements")
      .select("requirement_id, title, description, created_at, created_by_position, created_by_organization, created_by_name")
      .eq("office_key", officeKey)
      .order("created_at", { ascending: false });

    if (requirementsError) {
      throw new Error(`Failed to fetch requirements: ${requirementsError.message}`);
    }

    return (requirements ?? []).map((r: any) => ({
      id: r.requirement_id,
      title: r.title,
      description: r.description,
      createdAt: r.created_at,
      createdByPosition: r.created_by_position,
      createdByOrganization: r.created_by_organization,
      createdByName: r.created_by_name,
    }));
  } catch (error) {
    logServerError("office.getActiveRequirementsByOfficeKey", error);
    throw error;
  }
}
