"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { requireAdmin } from "@/lib/middleware/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logServerError } from "@/lib/logging";
import { z } from "zod";

const CreateOrganizationSchema = z.object({
  organization_code: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  sort_order: z.number().int().min(0).optional(),
});

const UpdateOrganizationSchema = z.object({
  organization_id: z.number().int().positive(),
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  is_active: z.boolean().optional(),
  sort_order: z.number().int().min(0).optional(),
});

const DeleteOrganizationSchema = z.object({
  organization_id: z.number().int().positive(),
});

async function requireAdminCampus(): Promise<number> {
  await requireAdmin();
  const session = await getSession();
  if (!session?.campus) {
    throw new Error("Your account has no assigned campus.");
  }
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Database is not configured.");
  }
  const { data: campus } = await supabase
    .from("campuses")
    .select("id")
    .eq("name", session.campus)
    .maybeSingle();
  if (!campus) {
    throw new Error(`Campus "${session.campus}" not found.`);
  }
  return campus.id;
}

export async function createOrganization(data: z.infer<typeof CreateOrganizationSchema>): Promise<number> {
  const campusId = await requireAdminCampus();
  const validated = CreateOrganizationSchema.parse(data);

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Check if organization code already exists for this campus
    const { data: existing } = await supabase
      .from("organizations")
      .select("organization_id")
      .eq("campus_id", campusId)
      .eq("organization_code", validated.organization_code)
      .maybeSingle();

    if (existing) {
      throw new Error(`Organization code "${validated.organization_code}" already exists for this campus. Please use a different code.`);
    }

    const { data: result, error } = await supabase.from("organizations").insert({
      campus_id: campusId,
      organization_code: validated.organization_code,
      title: validated.title,
      description: validated.description || null,
      sort_order: validated.sort_order ?? 0,
    }).select("organization_id").single();

    if (error) {
      throw new Error(`Failed to create organization: ${error.message}`);
    }

    revalidatePath("/admin/organization");
    return result.organization_id;
  } catch (error) {
    logServerError("admin.organization.create", error);
    throw error;
  }
}

export async function updateOrganization(data: z.infer<typeof UpdateOrganizationSchema>): Promise<void> {
  const campusId = await requireAdminCampus();
  const validated = UpdateOrganizationSchema.parse(data);

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    const updates: Record<string, unknown> = {};
    if (validated.title !== undefined) updates.title = validated.title;
    if (validated.description !== undefined) updates.description = validated.description;
    if (validated.is_active !== undefined) updates.is_active = validated.is_active;
    if (validated.sort_order !== undefined) updates.sort_order = validated.sort_order;

    const { error } = await supabase
      .from("organizations")
      .update(updates)
      .eq("organization_id", validated.organization_id)
      .eq("campus_id", campusId);

    if (error) {
      throw new Error(`Failed to update organization: ${error.message}`);
    }

    revalidatePath("/admin/organization");
  } catch (error) {
    logServerError("admin.organization.update", error);
    throw error;
  }
}

export async function deleteOrganization(data: z.infer<typeof DeleteOrganizationSchema>): Promise<void> {
  const campusId = await requireAdminCampus();
  const validated = DeleteOrganizationSchema.parse(data);

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    const { error } = await supabase
      .from("organizations")
      .delete()
      .eq("organization_id", validated.organization_id)
      .eq("campus_id", campusId);

    if (error) {
      throw new Error(`Failed to delete organization: ${error.message}`);
    }

    revalidatePath("/admin/organization");
  } catch (error) {
    logServerError("admin.organization.delete", error);
    throw error;
  }
}

export async function deleteAllOrganizations(): Promise<void> {
  const campusId = await requireAdminCampus();

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    const { error } = await supabase
      .from("organizations")
      .delete()
      .eq("campus_id", campusId);

    if (error) {
      throw new Error(`Failed to delete all organizations: ${error.message}`);
    }

    revalidatePath("/admin/organization");
  } catch (error) {
    logServerError("admin.organization.deleteAll", error);
    throw error;
  }
}
