"use server";

import { revalidatePath } from "next/cache";
import { getSession, ROLES } from "@/lib/auth";
import { createAdminUser } from "@/lib/data/admin-users";
import { logServerError } from "@/lib/logging";
import { CreateUserSchema } from "@/lib/validators/user";
import type { CreateUserInput, CreateUserResult } from "@/types/eclearance";
import { ZodError } from "zod";

export async function createOfficeSubUser(
  data: CreateUserInput & { isCountersigner?: boolean }
): Promise<CreateUserResult> {
  const session = await getSession();
  
  if (!session || session.role !== ROLES.OFFICE) {
    throw new Error("Forbidden: Only office users can create sub-users");
  }

  const campusScope = session.campus;
  const officeScope = session.office;

  try {
    const validated = CreateUserSchema.parse({
      ...data,
      campus: campusScope ?? data.campus,
      office: officeScope ?? data.office,
      role: "office", // Sub-users for offices are always office role
    });

    // Create the sub-user with office role
    const result = await createAdminUser({ ...validated, roles: [validated.role] }, campusScope);

    // If marked as countersigner, assign them as countersigner for the office
    if (data.isCountersigner && result.ismisId) {
      const { createAdminClient } = await import("@/lib/supabase/admin");
      const supabase = createAdminClient();
      
      if (supabase) {
        // Get the office_id for the current office
        const { data: officeData } = await supabase
          .from("clearance_offices")
          .select("office_id")
          .eq("office_key", officeScope)
          .limit(1)
          .single();

        if (officeData) {
          // Add to office_countersigners table
          await supabase
            .from("office_countersigners")
            .insert({
              office_id: officeData.office_id,
              staff_ismis_id: Number(result.ismisId),
              assigned_by: session.uid || '',
            });
        }
      }
    }

    revalidatePath("/office/users");
    revalidatePath("/office/dashboard");

    return { message: "Sub-user created successfully." };
  } catch (error) {
    if (error instanceof ZodError) {
      // Extract first validation error message
      const firstError = error.issues[0];
      const fieldPath = firstError.path.join(".");
      throw new Error(`${firstError.message}`);
    }
    logServerError("office.users.createSubUser", error);
    throw error;
  }
}

export async function deleteOfficeSubUser(userId: number): Promise<{ message: string }> {
  const session = await getSession();
  
  if (!session || session.role !== ROLES.OFFICE) {
    throw new Error("Forbidden: Only office users can delete sub-users");
  }

  const campusScope = session.campus;
  const officeScope = session.office;

  try {
    const { deleteAdminUser } = await import("@/lib/data/admin-users");
    
    // Delete the sub-user (they have office role)
    await deleteAdminUser(userId, "office", campusScope);
    
    revalidatePath("/office/users");
    revalidatePath("/office/dashboard");

    return { message: "Sub-user deleted successfully." };
  } catch (error) {
    logServerError("office.users.deleteSubUser", error);
    throw error;
  }
}
