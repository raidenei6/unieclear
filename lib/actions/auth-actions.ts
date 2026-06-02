"use server";

import { redirect } from "next/navigation";
import {
  clearSession,
  isSupabaseConfigured,
  setDevSession,
} from "@/lib/auth";
import { ROLE_HOME, ROLES } from "@/lib/constants";
import { findDevUser } from "@/lib/dev-user-registry";
import { logServerError } from "@/lib/logging";
import { createClient } from "@/lib/supabase/server";
import { resolveUserProfile } from "@/lib/user-profile";
import { LoginSchema } from "@/lib/validators/auth";
import type { DevAccount } from "@/lib/dev-user-registry";

async function signInWithDevAccount(devUser: DevAccount) {
  await setDevSession({
    uid: `dev-${devUser.loginId}`,
    userId: devUser.loginId,
    role: devUser.role,
    campus: devUser.campus,
    name: devUser.name,
    office: devUser.office,
    email: devUser.email,
  });
  redirect(ROLE_HOME[devUser.role]);
}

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
        if (process.env.NODE_ENV === "development") {
          const devUser = findDevUser(userId, password);
          if (devUser) {
            await signInWithDevAccount(devUser);
          }
        }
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

      // For students, check if they need to register
      if (profile.role === ROLES.STUDENT && !profile.userId) {
        await supabase.auth.signOut();
        return {
          error: {
            _form: [
              "Please register your student account first at /register",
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

    await signInWithDevAccount(devUser);
  } catch (error) {
    if (error instanceof Error && error.message === "NEXT_REDIRECT") {
      throw error;
    }
    logServerError("auth.signIn", error);
    return { error: { _form: ["Sign in failed. Please try again."] } };
  }
}

export async function signInFaculty(formData: FormData) {
  const parsed = LoginSchema.safeParse({
    userId: formData.get("userId"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  const { userId, password } = parsed.data;

  try {
    // First try dev account authentication (for office/registrar)
    const devUser = findDevUser(userId, password);
    if (devUser) {
      console.log("Found dev user:", devUser.loginId, devUser.role);
      // Only allow office and registrar roles
      if (devUser.role !== ROLES.OFFICE && devUser.role !== ROLES.REGISTRAR) {
        return {
          error: {
            _form: [
              "This login page is for office and registrar staff only. Please use the appropriate login page for your role.",
            ],
          },
        };
      }
      await signInWithDevAccount(devUser);
    }

    // If dev account not found, check database directly for staff users
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      if (!supabase) {
        return { error: { _form: ["Supabase is not configured."] } };
      }

      // Check if staff user exists in database
      console.log("Looking up staff user with ISMIS ID:", userId);
      const { data: staffUser, error: staffError } = await supabase
        .from("staff_users")
        .select("*")
        .eq("ismis_id", Number.parseInt(userId, 10))
        .eq("status", "active")
        .maybeSingle();

      console.log("Staff user lookup result:", { staffUser, staffError });

      if (staffError) {
        console.error("Staff user lookup error:", staffError);
      }

      if (staffUser) {
        console.log("Found staff user in database:", staffUser.ismis_id, staffUser.role, "auth_user_id:", staffUser.auth_user_id);
        
        // If staff user has auth_user_id, try Supabase auth
        if (staffUser.auth_user_id) {
          console.log("Attempting Supabase auth with email:", `${userId}@bisu.local`);
          const { data, error } = await supabase.auth.signInWithPassword({
            email: userId.includes("@") ? userId : `${userId}@bisu.local`,
            password,
          });

          console.log("Supabase auth result:", { data, error });

          if (!error && data.user) {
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

            // Only allow office and registrar roles
            if (profile.role !== ROLES.OFFICE && profile.role !== ROLES.REGISTRAR) {
              await supabase.auth.signOut();
              return {
                error: {
                  _form: [
                    "This login page is for office and registrar staff only. Please use the appropriate login page for your role.",
                  ],
                },
              };
            }

            redirect(ROLE_HOME[profile.role]);
          }
        } else {
          // Staff user exists but no auth_user_id - this is a dev account fallback
          // Since we don't have the password stored, we can't authenticate
          console.log("Staff user exists without auth_user_id - authentication not possible without password");
          return {
            error: {
              _form: [
                "This account was created without proper authentication. Please delete and recreate the account from the admin panel.",
              ],
            },
          };
        }
      }
    }

    console.log("No dev user or staff user found for:", userId);
    return {
      error: {
        _form: ["Account not found. Please contact your administrator to create your account."],
      },
    };
  } catch (error) {
    if (error instanceof Error && error.message === "NEXT_REDIRECT") {
      throw error;
    }
    logServerError("auth.signInFaculty", error);
    return { error: { _form: ["Sign in failed. Please try again."] } };
  }
}

export async function signOut() {
  await clearSession();
  redirect("/login");
}
