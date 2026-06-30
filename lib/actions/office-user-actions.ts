"use server";

import { revalidatePath } from "next/cache";
import { getSession, ROLES } from "@/lib/auth";
import { CAMPUS_ID_BY_NAME } from "@/lib/constants";
import { logServerError } from "@/lib/logging";
import { z } from "zod";
import bcrypt from "bcrypt";

const CreateOfficeSubUserSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  middleName: z.string().optional(),
  email: z.string().email("Invalid email format"),
  ismisId: z.string().min(1, "ISMIS ID is required"),
  password: z.string().min(8, "Password must be at least 8 characters").max(20, "Password must be at most 20 characters"),
  designationId: z.number().optional(),
  organizationId: z.number().optional(),
  positionId: z.number().optional(),
  isCountersigner: z.boolean().default(false),
});

export async function createOfficeSubUser(
  data: z.infer<typeof CreateOfficeSubUserSchema>
): Promise<{ message: string }> {
  const session = await getSession();
  
  if (!session || session.role !== ROLES.OFFICE) {
    throw new Error("Forbidden: Only office users can create sub-users");
  }

  const campusScope = session.campus;
  const officeScope = session.office;

  if (!campusScope || !officeScope) {
    throw new Error("Campus and office must be assigned");
  }

  try {
    const validated = CreateOfficeSubUserSchema.parse(data);

    const { createAdminClient } = await import("@/lib/supabase/admin");
    const supabase = createAdminClient();
    
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    const campusId = CAMPUS_ID_BY_NAME[campusScope];
    if (!campusId) {
      throw new Error(`Campus "${campusScope}" not found.`);
    }

    // For student organization office, automatically use ADVISER FOR ORG designation
    let designationId = validated.designationId;
    if (officeScope === "student_organization" && validated.organizationId) {
      const { data: designationData } = await supabase
        .from("designations")
        .select("designation_id")
        .eq("designation_key", "adviser_for_org")
        .single();

      if (designationData) {
        designationId = designationData.designation_id;
      }
    }

    // For student government office, use position_id instead of designation_id
    let positionId = validated.positionId;
    if (officeScope === "student_government" || officeScope === "ssg") {
      designationId = undefined; // Clear designation_id for student government
    }

    // Hash the password before storing
    const hashedPassword = await bcrypt.hash(validated.password, 10);

    // Insert into office_sub_users table
    const { error: insertError } = await supabase
      .from("office_sub_users")
      .insert({
        campus_id: campusId,
        office_key: officeScope,
        organization_id: validated.organizationId || null,
        first_name: validated.firstName,
        last_name: validated.lastName,
        middle_name: validated.middleName || null,
        email: validated.email,
        ismis_id: validated.ismisId,
        password: hashedPassword,
        designation_id: designationId || null,
        position_id: positionId || null,
        is_countersigner: validated.isCountersigner,
        created_by: session.uid || '',
      });

    if (insertError) {
      throw new Error(`Failed to create sub-user: ${insertError.message}`);
    }

    revalidatePath("/office/users");
    revalidatePath("/office/dashboard");

    return { message: "Sub-user created successfully." };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("office.users.createSubUser", error);
    throw error;
  }
}

export async function deleteOfficeSubUser(subUserId: number): Promise<{ message: string }> {
  const session = await getSession();
  
  if (!session || session.role !== ROLES.OFFICE) {
    throw new Error("Forbidden: Only office users can delete sub-users");
  }

  const campusScope = session.campus;
  const officeScope = session.office;

  if (!campusScope || !officeScope) {
    throw new Error("Campus and office must be assigned");
  }

  try {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const supabase = createAdminClient();
    
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    const campusId = CAMPUS_ID_BY_NAME[campusScope];
    if (!campusId) {
      throw new Error(`Campus "${campusScope}" not found.`);
    }

    // Delete from office_sub_users table
    const { error: deleteError } = await supabase
      .from("office_sub_users")
      .delete()
      .eq("sub_user_id", subUserId)
      .eq("campus_id", campusId)
      .eq("office_key", officeScope);

    if (deleteError) {
      throw new Error(`Failed to delete sub-user: ${deleteError.message}`);
    }
    
    revalidatePath("/office/users");
    revalidatePath("/office/dashboard");

    return { message: "Sub-user deleted successfully." };
  } catch (error) {
    logServerError("office.users.deleteSubUser", error);
    throw error;
  }
}
