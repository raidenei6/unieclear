"use server";

import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { logServerError } from "@/lib/logging";

export async function changeOfficePassword(data: {
  currentPassword: string;
  newPassword: string;
}) {
  const session = await getSession();
  if (!session?.userId) {
    return { error: "Not authenticated" };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { error: "Database is not configured" };
  }

  const adminSupabase = createAdminClient();
  if (!adminSupabase) {
    return { error: "Database admin client is not configured" };
  }

  try {
    // Get the user's ISMIS ID from session
    const ismisId = Number.parseInt(session.userId, 10);
    if (Number.isNaN(ismisId)) {
      return { error: "Invalid user ID" };
    }

    // Get the user's email
    const { data: user, error: userError } = await adminSupabase
      .from("users")
      .select("email, auth_user_id")
      .eq("ismis_id", ismisId)
      .maybeSingle();

    if (userError || !user) {
      return { error: "User not found" };
    }

    // If user has auth_user_id, use Supabase auth to change password
    if (user.auth_user_id) {
      // First verify current password
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: data.currentPassword,
      });

      if (signInError || !signInData.user) {
        return { error: "Current password is incorrect" };
      }

      // Update password
      const { error: updateError } = await supabase.auth.updateUser({
        password: data.newPassword,
      });

      if (updateError) {
        logServerError("office.changePassword", updateError);
        return { error: "Failed to update password" };
      }

      return { success: true };
    } else {
      // User doesn't have auth_user_id - this shouldn't happen in production
      return { error: "Account not properly configured for password changes" };
    }
  } catch (error) {
    logServerError("office.changePassword", error);
    return { error: "Failed to change password" };
  }
}
