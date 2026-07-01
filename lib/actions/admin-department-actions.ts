"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { CAMPUS_ID_BY_NAME } from "@/lib/constants";
import { logServerError } from "@/lib/logging";

export async function createDepartment(data: {
  department_key: string;
  title: string;
  sort_order?: number;
  college_id?: number | null;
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

  // Check if department_key already exists for this campus
  const { data: existingDept, error: checkError } = await supabase
    .from("departments")
    .select("department_key")
    .eq("campus_id", campusId)
    .eq("department_key", data.department_key)
    .single();

  if (checkError && checkError.code !== "PGRST116") {
    logServerError("admin.departments.create.check", checkError);
    throw new Error(`Failed to check existing department: ${checkError.message}`);
  }

  if (existingDept) {
    throw new Error(`Department key "${data.department_key}" already exists for this campus. Please use a unique key.`);
  }

  const { error } = await supabase.from("departments").insert({
    campus_id: campusId,
    department_key: data.department_key,
    title: data.title,
    sort_order: data.sort_order ?? 0,
    is_active: true,
    college_id: data.college_id ?? null,
  });

  if (error) {
    logServerError("admin.departments.create", error);
    throw new Error(`Failed to create department: ${error.message}`);
  }

  revalidatePath("/admin/department-management");
  revalidatePath("/admin/users/create");
}

export async function updateDepartment(data: {
  department_id: number;
  title?: string;
  is_active?: boolean;
  sort_order?: number;
  college_id?: number | null;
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
  if (data.college_id !== undefined) updateData.college_id = data.college_id;

  const { error } = await supabase
    .from("departments")
    .update(updateData)
    .eq("department_id", data.department_id)
    .eq("campus_id", campusId);

  if (error) {
    logServerError("admin.departments.update", error);
    throw new Error(`Failed to update department: ${error.message}`);
  }

  revalidatePath("/admin/department-management");
  revalidatePath("/admin/users/create");
}

export async function deleteDepartment(data: {
  department_id: number;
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
    .from("departments")
    .delete()
    .eq("department_id", data.department_id)
    .eq("campus_id", campusId);

  if (error) {
    logServerError("admin.departments.delete", error);
    throw new Error(`Failed to delete department: ${error.message}`);
  }

  revalidatePath("/admin/department-management");
  revalidatePath("/admin/users/create");
}
