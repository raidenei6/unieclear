import { NextResponse } from "next/server";
import { ROLE_HOME } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { resolveUserProfile } from "@/lib/user-profile";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next");

  if (!code) {
    return NextResponse.redirect(
      `${origin}/student/login?error=${encodeURIComponent("Missing sign-in code.")}`
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.redirect(
      `${origin}/student/login?error=${encodeURIComponent("Auth is not configured.")}`
    );
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(
      `${origin}/student/login?error=${encodeURIComponent(error.message)}`
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(
      `${origin}/student/login?error=${encodeURIComponent("Sign-in failed.")}`
    );
  }

  const profile = await resolveUserProfile(user);
  if (!profile) {
    await supabase.auth.signOut();
    return NextResponse.redirect(
      `${origin}/student/login?error=${encodeURIComponent("Account is missing a valid role or campus.")}`
    );
  }

  const destination =
    next && next.startsWith("/") ? next : ROLE_HOME[profile.role];

  return NextResponse.redirect(`${origin}${destination}`);
}
