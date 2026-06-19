"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { CAMPUS_ID_BY_NAME } from "@/lib/constants";
import { getSession } from "@/lib/auth";

export async function createSystem(data: {
  system_key: string;
  title: string;
  sort_order?: number;
}) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    throw new Error("Unauthorized");
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client not configured");
  }

  const { system_key, title, sort_order } = data;
  const campusId = CAMPUS_ID_BY_NAME[session.campus];

  if (!campusId) {
    throw new Error(`Campus "${session.campus}" not found.`);
  }

  const { error } = await supabase.from("systems").insert({
    system_key,
    title,
    sort_order: sort_order ?? 0,
    campus_id: campusId,
  });

  if (error) {
    throw new Error(`Failed to create system: ${error.message}`);
  }

  revalidatePath("/admin/system-management");
}

export async function updateSystem(data: {
  system_id: number;
  title: string;
  is_active: boolean;
}) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    throw new Error("Unauthorized");
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client not configured");
  }

  const { system_id, title, is_active } = data;

  const { error } = await supabase
    .from("systems")
    .update({
      title,
      is_active: is_active,
    })
    .eq("id", system_id);

  if (error) {
    throw new Error(`Failed to update system: ${error.message}`);
  }

  revalidatePath("/admin/system-management");
}

export async function deleteSystem(systemId: number) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    throw new Error("Unauthorized");
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client not configured");
  }

  const { error } = await supabase
    .from("systems")
    .delete()
    .eq("id", systemId);

  if (error) {
    throw new Error(`Failed to delete system: ${error.message}`);
  }

  revalidatePath("/admin/system-management");
}

/**
 * Diagnostic function to find and fix registrar users without campus assignments.
 * Only available to super admins for troubleshooting.
 */
export async function fixRegistrarCampusAssignments(): Promise<{
  fixed: number;
  message: string;
  details: Array<{ ismisId: number; campus: string }>;
}> {
  const session = await getSession();
  if (session?.role !== "admin") {
    throw new Error("This action requires admin access.");
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client not configured");
  }

  // Find all registrars
  const { data: registrars, error: queryError } = await supabase
    .from("staff_users")
    .select("ismis_id, campus_id, auth_user_id, first_name, last_name")
    .eq("role", "registrar")
    .eq("status", "active");

  if (queryError) {
    throw new Error(`Failed to query registrars: ${queryError.message}`);
  }

  // For each registrar without a campus_id, try to fix it
  const fixes: Array<{ ismisId: number; campus: string }> = [];
  let fixedCount = 0;

  for (const registrar of registrars ?? []) {
    if (!registrar.campus_id) {
      // Try to find from their profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("campus_id")
        .eq("id", registrar.auth_user_id)
        .maybeSingle();

      if (profile?.campus_id) {
        // Campus found in profile, update staff_users
        const { error: updateError } = await supabase
          .from("staff_users")
          .update({ campus_id: profile.campus_id })
          .eq("ismis_id", registrar.ismis_id);

        if (!updateError) {
          const { CAMPUS_NAME_BY_ID } = await import("@/lib/constants");
          fixes.push({
            ismisId: registrar.ismis_id,
            campus: CAMPUS_NAME_BY_ID[profile.campus_id] || `ID: ${profile.campus_id}`,
          });
          fixedCount++;
        }
      }
    }
  }

  return {
    fixed: fixedCount,
    message: `Fixed ${fixedCount} registrar campus assignments.`,
    details: fixes,
  };
}
