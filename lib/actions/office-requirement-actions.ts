"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/middleware/auth";
import { CAMPUS_ID_BY_NAME, ROLES, getOfficeLabel } from "@/lib/constants";
import { logServerError } from "@/lib/logging";
import type { OfficeRequirement } from "@/types/eclearance";

const RequirementSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(200),
  description: z.string().trim().max(4000).optional().default(""),
});

function mapRow(row: any): OfficeRequirement {
  return {
    id: Number(row.requirement_id),
    title: row.title,
    description: row.description ?? "",
    officeKey: row.office_key,
    officeName: row.office_name,
    createdAt: row.created_at ?? null,
  };
}

async function requireOfficeContext() {
  await requireRole(ROLES.OFFICE);
  const session = await getSession();
  if (!session?.office || !session.campus) {
    throw new Error("Your office account is missing campus or office assignment.");
  }
  const campusId = CAMPUS_ID_BY_NAME[session.campus];
  if (!campusId) {
    throw new Error(`Campus "${session.campus}" not found.`);
  }
  return { session, campusId, officeKey: session.office };
}

export async function createOfficeRequirement(
  title: string,
  description?: string
): Promise<OfficeRequirement> {
  const { session, campusId, officeKey } = await requireOfficeContext();
  const validated = RequirementSchema.parse({ title, description });

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Supabase admin client is not configured.");
    }

    const { data, error } = await supabase
      .from("office_requirements")
      .insert({
        campus_id: campusId,
        office_key: officeKey,
        office_name: getOfficeLabel(officeKey),
        title: validated.title,
        description: validated.description,
        created_by: session.uid?.includes("-") ? session.uid : null,
      })
      .select("requirement_id, title, description, office_key, office_name, created_at")
      .single();

    if (error || !data) {
      throw new Error(`Failed to create requirement: ${error?.message}`);
    }

    revalidatePath("/office/dashboard");
    revalidatePath("/student/dashboard");
    return mapRow(data);
  } catch (error) {
    logServerError("office.requirements.create", error);
    throw error;
  }
}

export async function updateOfficeRequirement(
  id: number,
  title: string,
  description?: string
): Promise<OfficeRequirement> {
  const { campusId, officeKey } = await requireOfficeContext();
  const validated = RequirementSchema.parse({ title, description });

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Supabase admin client is not configured.");
    }

    // Scope the update to this office + campus so an office can only edit its own.
    const { data, error } = await supabase
      .from("office_requirements")
      .update({
        title: validated.title,
        description: validated.description,
      })
      .eq("requirement_id", id)
      .eq("campus_id", campusId)
      .eq("office_key", officeKey)
      .select("requirement_id, title, description, office_key, office_name, created_at")
      .single();

    if (error || !data) {
      throw new Error(
        `Failed to update requirement: ${error?.message ?? "not found"}`
      );
    }

    revalidatePath("/office/dashboard");
    revalidatePath("/student/dashboard");
    return mapRow(data);
  } catch (error) {
    logServerError("office.requirements.update", error);
    throw error;
  }
}

export async function deleteOfficeRequirement(id: number): Promise<void> {
  const { campusId, officeKey } = await requireOfficeContext();

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Supabase admin client is not configured.");
    }

    const { error } = await supabase
      .from("office_requirements")
      .delete()
      .eq("requirement_id", id)
      .eq("campus_id", campusId)
      .eq("office_key", officeKey);

    if (error) {
      throw new Error(`Failed to delete requirement: ${error.message}`);
    }

    revalidatePath("/office/dashboard");
    revalidatePath("/student/dashboard");
  } catch (error) {
    logServerError("office.requirements.delete", error);
    throw error;
  }
}
