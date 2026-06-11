"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/middleware/auth";
import { getSession } from "@/lib/auth";
import { logServerError } from "@/lib/logging";
import { createCampusAdminDirect } from "@/lib/supabase/queries";
import { CreateCampusAdminSchema } from "@/lib/validators/campus-admin";
import type { CreateCampusAdminInput } from "@/types/eclearance";

export async function createCampusAdminAccount(
  data: CreateCampusAdminInput
): Promise<void> {
  await requireSuperAdmin();
  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized");
  }

  const validated = CreateCampusAdminSchema.parse(data);

  try {
    await createCampusAdminDirect({
      adminId: validated.adminId,
      password: validated.password,
      firstName: validated.firstName,
      lastName: validated.lastName,
      campus: validated.campus,
      superAdminId: session.userId,
    });

    revalidatePath("/super-admin/dashboard");
    revalidatePath("/super-admin/admins");
  } catch (error) {
    logServerError("super-admin.admins.create", error);
    throw error;
  }
}
