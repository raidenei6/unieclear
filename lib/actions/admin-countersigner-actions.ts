"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { requireAdmin } from "@/lib/middleware/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logServerError } from "@/lib/logging";
import { z } from "zod";

const AddCountersignerSchema = z.object({
  office_id: z.number().int().positive(),
  staff_ismis_id: z.number().int().positive(),
});

const RemoveCountersignerSchema = z.object({
  id: z.number().int().positive(),
});

const UpdateCountersignStatusSchema = z.object({
  student_clearance_status_id: z.number().int().positive(),
  countersign_status: z.enum(["pending", "countersigned", "not_cleared"]),
  countersign_remarks: z.string().optional(),
});

async function requireOfficeOrAdmin(): Promise<void> {
  const session = await getSession();
  if (!session) {
    throw new Error("Not authenticated");
  }
  
  const role = session.role;
  if (role !== "admin" && role !== "office" && role !== "registrar") {
    throw new Error("Unauthorized: Only admins, registrars, and office staff can manage countersigners");
  }
}

export async function addCountersigner(data: z.infer<typeof AddCountersignerSchema>): Promise<void> {
  await requireOfficeOrAdmin();
  const session = await getSession();
  if (!session) {
    throw new Error("Not authenticated");
  }
  const validated = AddCountersignerSchema.parse(data);

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Verify the office exists and user has access
    const { data: office, error: officeError } = await supabase
      .from("clearance_offices")
      .select(`
        *,
        clearances!inner(campus_id)
      `)
      .eq("office_id", validated.office_id)
      .single();

    if (officeError || !office) {
      throw new Error("Office not found");
    }

    // Campus admins can only add countersigners to offices in their campus
    if (session.role === "admin") {
      const { data: campus } = await supabase
        .from("campuses")
        .select("id")
        .eq("name", session.campus)
        .maybeSingle();
      
      if (!campus || campus.id !== office.clearances.campus_id) {
        throw new Error("Unauthorized: You can only manage countersigners in your campus");
      }
    }

    // Office staff can only add countersigners to their assigned office
    if (session.role === "office") {
      // Get the user's ismis_id from users table
      const { data: user } = await supabase
        .from("users")
        .select("ismis_id")
        .eq("auth_user_id", session.uid)
        .maybeSingle();

      if (!user) {
        throw new Error("User not found");
      }

      const { data: staffOffice } = await supabase
        .from("clearance_offices")
        .select("office_id")
        .eq("staff_ismis_id", user.ismis_id)
        .eq("office_id", validated.office_id)
        .maybeSingle();

      if (!staffOffice) {
        throw new Error("Unauthorized: You can only manage countersigners for your assigned office");
      }
    }

    // Verify the staff user exists and is in the same campus
    const { data: staff, error: staffError } = await supabase
      .from("staff_users")
      .select("ismis_id, campus_id")
      .eq("ismis_id", validated.staff_ismis_id)
      .single();

    if (staffError || !staff) {
      throw new Error("Staff user not found");
    }

    if (staff.campus_id !== office.clearances.campus_id) {
      throw new Error("Staff user must be from the same campus as the office");
    }

    // Add the countersigner
    const { error } = await supabase.from("office_countersigners").insert({
      office_id: validated.office_id,
      staff_ismis_id: validated.staff_ismis_id,
      assigned_by: session.uid,
    });

    if (error) {
      throw new Error(`Failed to add countersigner: ${error.message}`);
    }

    revalidatePath("/admin/offices");
    revalidatePath("/office/dashboard");
  } catch (error) {
    logServerError("admin.countersigners.add", error);
    throw error;
  }
}

export async function removeCountersigner(data: z.infer<typeof RemoveCountersignerSchema>): Promise<void> {
  await requireOfficeOrAdmin();
  const session = await getSession();
  if (!session) {
    throw new Error("Not authenticated");
  }
  const validated = RemoveCountersignerSchema.parse(data);

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Get the countersigner assignment to verify access
    const { data: countersigner, error: fetchError } = await supabase
      .from("office_countersigners")
      .select(`
        *,
        clearance_offices!inner(
          *,
          clearances!inner(campus_id)
        )
      `)
      .eq("id", validated.id)
      .single();

    if (fetchError || !countersigner) {
      throw new Error("Countersigner assignment not found");
    }

    // Campus admins can only remove countersigners from offices in their campus
    if (session.role === "admin") {
      const { data: campus } = await supabase
        .from("campuses")
        .select("id")
        .eq("name", session.campus)
        .maybeSingle();
      
      if (!campus || campus.id !== countersigner.clearance_offices.clearances.campus_id) {
        throw new Error("Unauthorized: You can only manage countersigners in your campus");
      }
    }

    // Office staff can only remove countersigners from their assigned office
    if (session.role === "office") {
      // Get the user's ismis_id from users table
      const { data: user } = await supabase
        .from("users")
        .select("ismis_id")
        .eq("auth_user_id", session.uid)
        .maybeSingle();

      if (!user) {
        throw new Error("User not found");
      }

      const { data: staffOffice } = await supabase
        .from("clearance_offices")
        .select("office_id")
        .eq("staff_ismis_id", user.ismis_id)
        .eq("office_id", countersigner.office_id)
        .maybeSingle();

      if (!staffOffice) {
        throw new Error("Unauthorized: You can only manage countersigners for your assigned office");
      }
    }

    // Remove the countersigner
    const { error } = await supabase
      .from("office_countersigners")
      .delete()
      .eq("id", validated.id);

    if (error) {
      throw new Error(`Failed to remove countersigner: ${error.message}`);
    }

    revalidatePath("/admin/offices");
    revalidatePath("/office/dashboard");
  } catch (error) {
    logServerError("admin.countersigners.remove", error);
    throw error;
  }
}

export async function updateCountersignStatus(data: z.infer<typeof UpdateCountersignStatusSchema>): Promise<void> {
  const session = await getSession();
  if (!session) {
    throw new Error("Not authenticated");
  }

  const validated = UpdateCountersignStatusSchema.parse(data);

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Verify the user is a countersigner for this office
    // Get the user's ismis_id from users table
    const { data: user } = await supabase
      .from("users")
      .select("ismis_id")
      .eq("auth_user_id", session.uid)
      .maybeSingle();

    if (!user) {
      throw new Error("User not found");
    }

    const { data: countersigner, error: countersignerError } = await supabase
      .from("office_countersigners")
      .select("office_id")
      .eq("staff_ismis_id", user.ismis_id)
      .single();

    if (countersignerError || !countersigner) {
      throw new Error("You are not authorized to countersign clearances");
    }

    // Get the student clearance status
    const { data: status, error: statusError } = await supabase
      .from("student_clearance_statuses")
      .select("office_id")
      .eq("id", validated.student_clearance_status_id)
      .single();

    if (statusError || !status) {
      throw new Error("Clearance status not found");
    }

    // Verify the countersigner is assigned to this office
    if (status.office_id !== countersigner.office_id) {
      throw new Error("You are not authorized to countersign clearances for this office");
    }

    // Update the countersign status
    const updateData: Record<string, unknown> = {
      countersign_status: validated.countersign_status,
    };

    if (validated.countersign_status === "countersigned") {
      updateData.countersigned_at = new Date().toISOString();
      updateData.countersigned_by = session.uid;
    }

    if (validated.countersign_remarks !== undefined) {
      updateData.countersign_remarks = validated.countersign_remarks;
    }

    const { error } = await supabase
      .from("student_clearance_statuses")
      .update(updateData)
      .eq("id", validated.student_clearance_status_id);

    if (error) {
      throw new Error(`Failed to update countersign status: ${error.message}`);
    }

    revalidatePath("/student/dashboard");
    revalidatePath("/office/dashboard");
  } catch (error) {
    logServerError("countersign.updateStatus", error);
    throw error;
  }
}

export async function getOfficeCountersigners(officeId: number) {
  const session = await getSession();
  if (!session) {
    throw new Error("Not authenticated");
  }

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    const { data, error } = await supabase
      .from("office_countersigners")
      .select(`
        *,
        staff_users!inner(
          ismis_id,
          first_name,
          last_name,
          middle_name,
          office
        )
      `)
      .eq("office_id", officeId);

    if (error) {
      throw new Error(`Failed to fetch countersigners: ${error.message}`);
    }

    return data;
  } catch (error) {
    logServerError("countersign.getOfficeCountersigners", error);
    throw error;
  }
}
