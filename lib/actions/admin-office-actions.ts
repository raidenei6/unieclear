"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { requireAdmin } from "@/lib/middleware/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logServerError } from "@/lib/logging";
import { z } from "zod";

const CreateOfficeSchema = z.object({
  office_key: z.string().min(1),
  title: z.string().min(1),
  sort_order: z.number().int().min(0).optional(),
});

const UpdateOfficeSchema = z.object({
  office_id: z.number().int().positive(),
  title: z.string().min(1).optional(),
  is_active: z.boolean().optional(),
  sort_order: z.number().int().min(0).optional(),
});

const DeleteOfficeSchema = z.object({
  office_id: z.number().int().positive(),
});

const SetTemplateSchema = z.object({
  clearance_type: z.enum(["internal", "graduating", "non_graduating"]),
  roles: z.array(
    z.object({
      office_key: z.string().min(1),
      title_override: z.string().optional(),
      sort_order: z.number().int().min(0),
    })
  ),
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

export async function createOffice(data: z.infer<typeof CreateOfficeSchema>): Promise<void> {
  const campusId = await requireAdminCampus();
  const validated = CreateOfficeSchema.parse(data);

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    const { error } = await supabase.from("offices").insert({
      campus_id: campusId,
      office_key: validated.office_key,
      title: validated.title,
      sort_order: validated.sort_order ?? 0,
    });

    if (error) {
      throw new Error(`Failed to create office: ${error.message}`);
    }

    revalidatePath("/admin/offices");
  } catch (error) {
    logServerError("admin.offices.create", error);
    throw error;
  }
}

export async function updateOffice(data: z.infer<typeof UpdateOfficeSchema>): Promise<void> {
  const campusId = await requireAdminCampus();
  const validated = UpdateOfficeSchema.parse(data);

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    const updates: Record<string, unknown> = {};
    if (validated.title !== undefined) updates.title = validated.title;
    if (validated.is_active !== undefined) updates.is_active = validated.is_active;
    if (validated.sort_order !== undefined) updates.sort_order = validated.sort_order;

    const { error } = await supabase
      .from("offices")
      .update(updates)
      .eq("office_id", validated.office_id)
      .eq("campus_id", campusId);

    if (error) {
      throw new Error(`Failed to update office: ${error.message}`);
    }

    revalidatePath("/admin/offices");
  } catch (error) {
    logServerError("admin.offices.update", error);
    throw error;
  }
}

export async function deleteOffice(data: z.infer<typeof DeleteOfficeSchema>): Promise<void> {
  const campusId = await requireAdminCampus();
  const validated = DeleteOfficeSchema.parse(data);

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    const { error } = await supabase
      .from("offices")
      .delete()
      .eq("office_id", validated.office_id)
      .eq("campus_id", campusId);

    if (error) {
      throw new Error(`Failed to delete office: ${error.message}`);
    }

    revalidatePath("/admin/offices");
  } catch (error) {
    logServerError("admin.offices.delete", error);
    throw error;
  }
}

export async function deleteAllOffices(): Promise<void> {
  const campusId = await requireAdminCampus();

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    const { error } = await supabase
      .from("offices")
      .delete()
      .eq("campus_id", campusId);

    if (error) {
      throw new Error(`Failed to delete all offices: ${error.message}`);
    }

    revalidatePath("/admin/offices");
  } catch (error) {
    logServerError("admin.offices.deleteAll", error);
    throw error;
  }
}

export async function setClearanceTemplate(
  data: z.infer<typeof SetTemplateSchema>
): Promise<void> {
  const campusId = await requireAdminCampus();
  const validated = SetTemplateSchema.parse(data);

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Delete existing template for this campus+type
    const { error: deleteError } = await supabase
      .from("clearance_type_offices")
      .delete()
      .eq("campus_id", campusId)
      .eq("clearance_type", validated.clearance_type);

    if (deleteError) {
      throw new Error(`Failed to clear existing template: ${deleteError.message}`);
    }

    // Insert new template rows
    if (validated.roles.length > 0) {
      const templateRows = validated.roles.map((role) => ({
        campus_id: campusId,
        clearance_type: validated.clearance_type,
        office_key: role.office_key,
        title_override: role.title_override || null,
        sort_order: role.sort_order,
      }));

      const { error: insertError } = await supabase
        .from("clearance_type_offices")
        .insert(templateRows);

      if (insertError) {
        throw new Error(`Failed to create template: ${insertError.message}`);
      }
    }

    revalidatePath("/admin/offices");
    revalidatePath("/registrar/dashboard");
  } catch (error) {
    logServerError("admin.offices.setTemplate", error);
    throw error;
  }
}
