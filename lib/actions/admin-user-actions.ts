"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { createAdminUser, deleteAdminUser } from "@/lib/data/admin-users";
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

    await createAdminUser(validated, campusScope);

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
