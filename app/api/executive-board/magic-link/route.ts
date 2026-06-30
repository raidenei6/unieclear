import { NextRequest, NextResponse } from "next/server";
import { verifyExecutiveBoardMagicLink } from "@/lib/magic-link";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEV_SESSION_COOKIE } from "@/lib/constants";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const token = searchParams.get("token");

  console.log("Magic link token:", token);

  if (!token) {
    console.log("No token provided");
    return NextResponse.redirect(new URL("/executive-board-login", request.url));
  }

  const verification = await verifyExecutiveBoardMagicLink(token);
  console.log("Verification result:", verification);

  if (!verification) {
    console.log("Token verification failed - token not found");
    return NextResponse.redirect(new URL("/executive-board-login?error=invalid", request.url));
  }

  if (verification.expired) {
    console.log("Token expired");
    return NextResponse.redirect(new URL("/executive-board-login?error=expired", request.url));
  }

  const supabase = createAdminClient();
  if (!supabase) {
    console.log("Supabase client not configured");
    return NextResponse.redirect(new URL("/executive-board-login?error=system", request.url));
  }

  const { data: boardMember, error: boardMemberError } = await supabase
    .from("executive_board")
    .select("*")
    .eq("board_member_id", verification.boardMemberId)
    .single();

  console.log("Board member:", boardMember);
  console.log("Board member error:", boardMemberError);

  if (!boardMember) {
    console.log("Board member not found");
    return NextResponse.redirect(new URL("/executive-board-login?error=not_found", request.url));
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

  console.log("Session payload created, redirecting to dashboard");

  const response = NextResponse.redirect(new URL("/executive-board/dashboard", request.url));
  response.cookies.set(DEV_SESSION_COOKIE, JSON.stringify(sessionPayload), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });

  return response;
}
