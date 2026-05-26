"use server";

import { redirect } from "next/navigation";
import {
  clearSession,
  isSupabaseConfigured,
  setDevSession,
} from "@/lib/auth";
import { ROLE_HOME } from "@/lib/constants";
import { findDevUser } from "@/lib/dev-user-registry";
import { logServerError } from "@/lib/logging";
import { createClient } from "@/lib/supabase/server";
import { resolveUserProfile } from "@/lib/user-profile";
import { LoginSchema } from "@/lib/validators/auth";

export async function signIn(formData: FormData) {
  const parsed = LoginSchema.safeParse({
    userId: formData.get("userId"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  const { userId, password } = parsed.data;

  try {
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      if (!supabase) {
        return { error: { _form: ["Supabase is not configured."] } };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: userId.includes("@") ? userId : `${userId}@bisu.local`,
        password,
      });

      if (error) {
        return { error: { _form: [error.message] } };
      }

      if (!data.user) {
        return { error: { _form: ["Sign in failed. Please try again."] } };
      }

      const profile = await resolveUserProfile(data.user);
      if (!profile) {
        await supabase.auth.signOut();
        return {
          error: {
            _form: [
              "Your account is missing a role or campus. Contact your administrator.",
            ],
          },
        };
      }

      redirect(ROLE_HOME[profile.role]);
    }

    const devUser = findDevUser(userId, password);
    if (!devUser) {
      return {
        error: {
          _form: ["Invalid ID or password."],
        },
      };
    }

    await setDevSession({
      uid: `dev-${devUser.loginId}`,
      userId: devUser.loginId,
      role: devUser.role,
      campus: devUser.campus,
      name: devUser.name,
      office: devUser.office,
    });

    redirect(ROLE_HOME[devUser.role]);
  } catch (error) {
    if (error instanceof Error && error.message === "NEXT_REDIRECT") {
      throw error;
    }
    logServerError("auth.signIn", error);
    return { error: { _form: ["Sign in failed. Please try again."] } };
  }
}

export async function signOut() {
  await clearSession();
  redirect("/login");
}
