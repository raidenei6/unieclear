"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEV_SESSION_COOKIE } from "@/lib/constants";
import { createAdminClient } from "@/lib/supabase/admin";
import { CAMPUS_ID_BY_NAME } from "@/lib/constants";
import bcrypt from "bcrypt";
import { z } from "zod";

const OfficeSubUserLoginSchema = z.object({
  ismisId: z.string().min(1, "ISMIS ID is required"),
  password: z.string().min(1, "Password is required"),
});

export async function loginOfficeSubUser(
  data: z.infer<typeof OfficeSubUserLoginSchema>
): Promise<{ success: boolean; message: string; user?: any }> {
  try {
    const validated = OfficeSubUserLoginSchema.parse(data);

    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Find the sub-user by ismis_id
    const { data: subUser, error: fetchError } = await supabase
      .from("office_sub_users")
      .select("*")
      .eq("ismis_id", validated.ismisId)
      .eq("is_active", true)
      .single();

    if (fetchError || !subUser) {
      return { success: false, message: "Invalid ISMIS ID or password" };
    }

    // Verify password
    const passwordMatch = await bcrypt.compare(validated.password, subUser.password);
    if (!passwordMatch) {
      return { success: false, message: "Invalid ISMIS ID or password" };
    }

    // Get campus name from campus_id
    const { data: campus } = await supabase
      .from("campuses")
      .select("name")
      .eq("id", subUser.campus_id)
      .single();

    const campusName = campus?.name || "Unknown";

    // Get organization name if applicable
    let organizationName = undefined;
    if (subUser.organization_id) {
      const { data: org } = await supabase
        .from("organizations")
        .select("title")
        .eq("organization_id", subUser.organization_id)
        .single();
      organizationName = org?.title;
    }

    // Get designation name if applicable
    let designationName = undefined;
    if (subUser.designation_id) {
      const { data: designation } = await supabase
        .from("designations")
        .select("display_name")
        .eq("designation_id", subUser.designation_id)
        .single();
      designationName = designation?.display_name;
    }

    // Get position name if applicable (for student government)
    let positionName = undefined;
    if (subUser.position_id) {
      const { data: position } = await supabase
        .from("positions")
        .select("title")
        .eq("position_id", subUser.position_id)
        .single();
      positionName = position?.title;
    }

    // Create session payload
    const sessionPayload = {
      uid: `sub_user_${subUser.sub_user_id}`,
      userId: `sub_user_${subUser.sub_user_id}`,
      role: "office_sub_user" as const,
      roles: ["office_sub_user" as const],
      campus: campusName,
      name: `${subUser.last_name}, ${subUser.first_name}${subUser.middle_name ? ` (${subUser.middle_name})` : ""}`,
      office: subUser.office_key,
      email: subUser.email,
      designation: designationName,
      organization: organizationName,
      position: positionName,
      subUserId: subUser.sub_user_id,
      isCountersigner: subUser.is_countersigner,
    };

    // Set session cookie
    const cookieStore = await cookies();
    cookieStore.set(DEV_SESSION_COOKIE, JSON.stringify(sessionPayload), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      return { success: false, message: firstError.message };
    }
    console.error("Office sub-user login error:", error);
    return { success: false, message: "An error occurred during login" };
  }

  redirect("/office-signatory/dashboard");
}

export async function getOfficeSubUserSession() {
  const cookieStore = await cookies();
  const raw = cookieStore.get(DEV_SESSION_COOKIE)?.value;
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    if (parsed.role === "office_sub_user") {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function logoutOfficeSubUser() {
  const cookieStore = await cookies();
  cookieStore.delete(DEV_SESSION_COOKIE);
}
