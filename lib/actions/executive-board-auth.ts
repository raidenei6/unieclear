"use server";

import { cookies } from "next/headers";
import { DEV_SESSION_COOKIE } from "@/lib/constants";
import { createAdminClient } from "@/lib/supabase/admin";
import bcrypt from "bcrypt";
import { z } from "zod";

const ExecutiveBoardLoginSchema = z.object({
  ismisId: z.string().min(1, "ISMIS ID is required"),
  password: z.string().min(1, "Password is required"),
});

export async function loginExecutiveBoard(
  data: z.infer<typeof ExecutiveBoardLoginSchema>
): Promise<{ success: boolean; message: string; user?: any }> {
  try {
    const validated = ExecutiveBoardLoginSchema.parse(data);

    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Find the executive board member by ismis_id
    const { data: boardMember, error: fetchError } = await supabase
      .from("executive_board")
      .select("*")
      .eq("ismis_id", validated.ismisId)
      .eq("is_active", true)
      .single();

    if (fetchError || !boardMember) {
      return { success: false, message: "Invalid ISMIS ID or password" };
    }

    // Verify password
    const passwordMatch = await bcrypt.compare(validated.password, boardMember.password);
    if (!passwordMatch) {
      return { success: false, message: "Invalid ISMIS ID or password" };
    }

    // Get organization name and campus from organization
    const { data: org } = await supabase
      .from("organizations")
      .select("title, campus_id")
      .eq("organization_id", boardMember.organization_id)
      .single();

    const organizationName = org?.title || "Unknown";

    // Get campus name from campus_id
    let campusName = "Unknown";
    if (org?.campus_id) {
      const { data: campus } = await supabase
        .from("campuses")
        .select("name")
        .eq("id", org.campus_id)
        .single();
      campusName = campus?.name || "Unknown";
    }

    // Create session payload
    const sessionPayload = {
      uid: `exec_board_${boardMember.board_member_id}`,
      userId: `exec_board_${boardMember.board_member_id}`,
      role: "executive_board" as const,
      roles: ["executive_board" as const],
      campus: campusName,
      name: `${boardMember.last_name}, ${boardMember.first_name}${boardMember.middle_name ? ` (${boardMember.middle_name})` : ""}`,
      email: boardMember.email,
      position: boardMember.position,
      organization: organizationName,
      boardMemberId: boardMember.board_member_id,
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

    return { success: true, message: "Login successful", user: sessionPayload };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      return { success: false, message: firstError.message };
    }
    console.error("Executive board login error:", error);
    return { success: false, message: "An error occurred during login" };
  }
}

export async function getExecutiveBoardSession() {
  const cookieStore = await cookies();
  const raw = cookieStore.get(DEV_SESSION_COOKIE)?.value;
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    if (parsed.role === "executive_board") {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function logoutExecutiveBoard() {
  const cookieStore = await cookies();
  cookieStore.delete(DEV_SESSION_COOKIE);
}
