"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { CAMPUS_ID_BY_NAME } from "@/lib/constants";
import { logServerError } from "@/lib/logging";

export async function createRank(data: {
  rank_key: string;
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

  const { error } = await supabase.from("ranks").insert({
    campus_id: campusId,
    rank_key: data.rank_key,
    title: data.title,
    sort_order: data.sort_order ?? 0,
    is_active: true,
  });

  if (error) {
    logServerError("admin.ranks.create", error);
    throw new Error(`Failed to create rank: ${error.message}`);
  }

  revalidatePath("/admin/rank-management");
  revalidatePath("/admin/users/create");
  revalidatePath("/admin/users");
}

export async function updateRank(data: {
  rank_id: number;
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
    .from("ranks")
    .update(updateData)
    .eq("rank_id", data.rank_id)
    .eq("campus_id", campusId);

  if (error) {
    logServerError("admin.ranks.update", error);
    throw new Error(`Failed to update rank: ${error.message}`);
  }

  revalidatePath("/admin/rank-management");
  revalidatePath("/admin/users/create");
  revalidatePath("/admin/users");
}

export async function deleteRank(data: {
  rank_id: number;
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
    .from("ranks")
    .delete()
    .eq("rank_id", data.rank_id)
    .eq("campus_id", campusId);

  if (error) {
    logServerError("admin.ranks.delete", error);
    throw new Error(`Failed to delete rank: ${error.message}`);
  }

  revalidatePath("/admin/rank-management");
  revalidatePath("/admin/users/create");
  revalidatePath("/admin/users");
}
