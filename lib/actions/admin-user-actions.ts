"use server";

import { revalidatePath } from "next/cache";
import { isSupabaseConfigured } from "@/lib/auth";
import { createAdminUser } from "@/lib/data/admin-users";
import { requireAdmin } from "@/lib/middleware/auth";
import { logServerError } from "@/lib/logging";
import { CreateUserSchema } from "@/lib/validators/user";
import type { CreateUserInput } from "@/types/eclearance";

export async function createUser(data: CreateUserInput): Promise<void> {
  await requireAdmin();
  const validated = CreateUserSchema.parse(data);

  try {
    if (isSupabaseConfigured()) {
      // TODO: supabase.auth.admin.createUser + profiles insert
      createAdminUser(validated);
    } else {
      createAdminUser(validated);
    }

    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/users");
    revalidatePath("/admin/students");
    revalidatePath("/admin/offices");
  } catch (error) {
    logServerError("admin.users.create", error);
    throw error;
  }
}
