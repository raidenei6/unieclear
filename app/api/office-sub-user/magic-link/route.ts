import { NextRequest, NextResponse } from "next/server";
import { verifyOfficeSubUserMagicLink } from "@/lib/magic-link";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEV_SESSION_COOKIE } from "@/lib/constants";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const token = searchParams.get("token");

  console.log("Office sub-user magic link token:", token);

  if (!token) {
    console.log("No token provided");
    return NextResponse.redirect(new URL("/office-sub-user-login", request.url));
  }

  const verification = await verifyOfficeSubUserMagicLink(token);
  console.log("Verification result:", verification);

  if (!verification) {
    console.log("Token verification failed - token not found");
    return NextResponse.redirect(new URL("/office-sub-user-login?error=invalid", request.url));
  }

  if (verification.expired) {
    console.log("Token expired");
    return NextResponse.redirect(new URL("/office-sub-user-login?error=expired", request.url));
  }

  const supabase = createAdminClient();
  if (!supabase) {
    console.log("Supabase client not configured");
    return NextResponse.redirect(new URL("/office-sub-user-login?error=system", request.url));
  }

  const { data: subUser, error: subUserError } = await supabase
    .from("office_sub_users")
    .select("*")
    .eq("sub_user_id", verification.subUserId)
    .single();

  console.log("Sub user:", subUser);
  console.log("Sub user error:", subUserError);

  if (!subUser) {
    console.log("Sub user not found");
    return NextResponse.redirect(new URL("/office-sub-user-login?error=not_found", request.url));
  }

  // Get campus name from campus_id
  const { CAMPUS_ID_BY_NAME } = await import("@/lib/constants");
  const campusName = Object.entries(CAMPUS_ID_BY_NAME).find(([_, id]) => id === subUser.campus_id)?.[0] || "Unknown";

  // Get organization name if available
  let organizationName = "";
  if (subUser.organization_id) {
    const { data: org } = await supabase
      .from("organizations")
      .select("title")
      .eq("organization_id", subUser.organization_id)
      .single();
    organizationName = org?.title || "";
  }

  // Create session payload
  const sessionPayload = {
    uid: `sub_user_${subUser.sub_user_id}`,
    userId: `sub_user_${subUser.sub_user_id}`,
    role: "office_sub_user" as const,
    roles: ["office_sub_user" as const],
    campus: campusName,
    office: subUser.office_key,
    subUserId: subUser.sub_user_id,
    name: `${subUser.last_name}, ${subUser.first_name}${subUser.middle_name ? ` (${subUser.middle_name})` : ""}`,
    email: subUser.email,
    organization: organizationName,
  };

  console.log("Session payload created, redirecting to dashboard");

  const response = NextResponse.redirect(new URL("/office-sub-user/dashboard", request.url));
  response.cookies.set(DEV_SESSION_COOKIE, JSON.stringify(sessionPayload), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });

  return response;
}
