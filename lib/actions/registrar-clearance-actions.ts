"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { createClearance } from "@/lib/data/clearances";
import { requireRole } from "@/lib/middleware/auth";
import { ROLES } from "@/lib/constants";
import { logServerError } from "@/lib/logging";
import { CreateClearanceSchema } from "@/lib/validators/clearance";
import type { CreateClearanceInput } from "@/types/eclearance";

export async function createClearanceCycle(
  data: CreateClearanceInput
): Promise<void> {
  await requireRole(ROLES.REGISTRAR);
  const session = await getSession();
  const campus = session?.campus;
  if (!campus) {
    throw new Error("Your account has no assigned campus.");
  }

  const validated = CreateClearanceSchema.parse({
    ...data,
    campus,
  });

  try {
    createClearance(validated);
    revalidatePath("/registrar/dashboard");
    revalidatePath("/office/dashboard");
  } catch (error) {
    logServerError("registrar.clearances.create", error);
    throw error;
  }
}
