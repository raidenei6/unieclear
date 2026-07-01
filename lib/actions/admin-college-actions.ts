"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { CAMPUS_ID_BY_NAME } from "@/lib/constants";
import { logServerError } from "@/lib/logging";

export async function createCollege(data: {
  college_key: string;
  title: string;
  sort_order?: number;
}): Promise<void> {
  const session = await getSession();
  const campusScope = session?.campus;

  if (!campusScope) {
    throw new Error("Campus scope is required");
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusScope];
  if (!campusId) {
    throw new Error(`Campus "${campusScope}" not found.`);
  }

  const { error } = await supabase.from("colleges").insert({
    campus_id: campusId,
    college_key: data.college_key,
    title: data.title,
    sort_order: data.sort_order ?? 0,
    is_active: true,
  });

  if (error) {
    logServerError("admin.colleges.create", error);
    throw new Error(`Failed to create college: ${error.message}`);
  }

  revalidatePath("/admin/colleges");
  revalidatePath("/admin/users/create");
}

export async function updateCollege(data: {
  college_id: number;
  title?: string;
  is_active?: boolean;
  sort_order?: number;
}): Promise<void> {
  const session = await getSession();
  const campusScope = session?.campus;

  if (!campusScope) {
    throw new Error("Campus scope is required");
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusScope];
  if (!campusId) {
    throw new Error(`Campus "${campusScope}" not found.`);
  }

  const updateData: any = {};
  if (data.title !== undefined) updateData.title = data.title;
  if (data.is_active !== undefined) updateData.is_active = data.is_active;
  if (data.sort_order !== undefined) updateData.sort_order = data.sort_order;

  const { error } = await supabase
    .from("colleges")
    .update(updateData)
    .eq("id", data.college_id)
    .eq("campus_id", campusId);

  if (error) {
    logServerError("admin.colleges.update", error);
    throw new Error(`Failed to update college: ${error.message}`);
  }

  revalidatePath("/admin/colleges");
  revalidatePath("/admin/users/create");
}

export async function deleteCollege(data: {
  college_id: number;
}): Promise<void> {
  const session = await getSession();
  const campusScope = session?.campus;

  if (!campusScope) {
    throw new Error("Campus scope is required");
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const campusId = CAMPUS_ID_BY_NAME[campusScope];
  if (!campusId) {
    throw new Error(`Campus "${campusScope}" not found.`);
  }

  const { error } = await supabase
    .from("colleges")
    .delete()
    .eq("id", data.college_id)
    .eq("campus_id", campusId);

  if (error) {
    logServerError("admin.colleges.delete", error);
    throw new Error(`Failed to delete college: ${error.message}`);
  }

  revalidatePath("/admin/colleges");
  revalidatePath("/admin/users/create");
}
