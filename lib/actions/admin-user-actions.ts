"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { createAdminUser, deleteAdminUser, deleteAllAdminUsers } from "@/lib/data/admin-users";
import { requireAdmin } from "@/lib/middleware/auth";
import { logServerError } from "@/lib/logging";
import { ROLES } from "@/lib/constants";
import { CreateUserSchema } from "@/lib/validators/user";
import type { CreateUserInput, CreateUserResult } from "@/types/eclearance";
import { ZodError } from "zod";

export async function createUser(
  data: CreateUserInput
): Promise<CreateUserResult> {
  await requireAdmin();
  const session = await getSession();
  const campusScope = session?.campus;

  try {
    const validated = CreateUserSchema.parse({
      ...data,
      campus: campusScope ?? data.campus,
    });

    // Students now self-register, admin cannot create student accounts
    if (validated.role === ROLES.STUDENT) {
      throw new Error("Students must register their own accounts at /student/register");
    }

    // Convert single role to roles array for createAdminUser
    await createAdminUser({ ...validated, roles: [validated.role] }, campusScope);

    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/users");
    revalidatePath("/admin/students");
    revalidatePath("/admin/offices");

    return { message: "User created successfully." };
  } catch (error) {
    if (error instanceof ZodError) {
      // Extract first validation error message
      const firstError = error.issues[0];
      const fieldPath = firstError.path.join(".");
      throw new Error(`${firstError.message}`);
    }
    logServerError("admin.users.create", error);
    throw error;
  }
}

export async function deleteUser(userId: number, role: string): Promise<{ message: string }> {
  await requireAdmin();
  const session = await getSession();
  const campusScope = session?.campus;

  try {
    await deleteAdminUser(userId, role, campusScope);

    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/users");
    revalidatePath("/admin/students");
    revalidatePath("/admin/offices");

    return { message: "User deleted successfully." };
  } catch (error) {
    logServerError("admin.users.delete", error);
    throw error;
  }
}

export async function deleteAllUsers(): Promise<{ message: string; deletedCount: number }> {
  await requireAdmin();
  const session = await getSession();
  const campusScope = session?.campus;

  try {
    const { deletedCount } = await deleteAllAdminUsers(campusScope);

    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/users");
    revalidatePath("/admin/students");
    revalidatePath("/admin/offices");

    return { message: `Successfully deleted ${deletedCount} users.`, deletedCount };
  } catch (error) {
    logServerError("admin.users.deleteAll", error);
    throw error;
  }
}

export async function updateUserCampus(
  userId: string,
  newCampus: string
): Promise<{ message: string }> {
  await requireAdmin();
  const session = await getSession();
  const adminCampus = session?.campus;

  // Only super admin can change campus assignments for registrars
  if (session?.role !== ROLES.SUPER_ADMIN) {
    throw new Error("Only super admins can update user campus assignments.");
  }

  try {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const { CAMPUS_ID_BY_NAME } = await import("@/lib/constants");
    const supabase = createAdminClient();
    
    if (!supabase) {
      throw new Error("Supabase admin client is not configured.");
    }

    const campusId = CAMPUS_ID_BY_NAME[newCampus];
    if (!campusId) {
      throw new Error(`Invalid campus: ${newCampus}`);
    }

    // Update the profiles table
    const { error: profileError } = await supabase
      .from("profiles")
      .update({ campus_id: campusId })
      .eq("id", userId);

    if (profileError) {
      throw new Error(`Failed to update profile: ${profileError.message}`);
    }

    // Also update users if this is a staff member
    await supabase
      .from("users")
      .update({ campus_id: campusId })
      .eq("auth_user_id", userId)
      .then(() => {});

    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/users");

    return { message: `User campus updated to ${newCampus}.` };
  } catch (error) {
    logServerError("admin.users.updateCampus", error);
    throw error;
  }
}
