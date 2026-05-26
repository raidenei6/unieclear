"use server";

import { revalidatePath } from "next/cache";
import { isSupabaseConfigured } from "@/lib/auth";
import { createCampusAdmin } from "@/lib/data/campus-admins";
import { requireSuperAdmin } from "@/lib/middleware/auth";
import { logServerError } from "@/lib/logging";
import { CreateCampusAdminSchema } from "@/lib/validators/campus-admin";
import type { CreateCampusAdminInput } from "@/types/eclearance";

export async function createCampusAdminAccount(
  data: CreateCampusAdminInput
): Promise<void> {
  await requireSuperAdmin();
  const validated = CreateCampusAdminSchema.parse(data);

  try {
    if (isSupabaseConfigured()) {
      // TODO: insert into campus_admins + supabase auth
      createCampusAdmin(validated);
    } else {
      createCampusAdmin(validated);
    }

    revalidatePath("/super-admin/dashboard");
    revalidatePath("/super-admin/admins");
  } catch (error) {
    logServerError("super-admin.admins.create", error);
    throw error;
  }
}
