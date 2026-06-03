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
import { createAdminClient } from "@/lib/supabase/admin";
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
  const expectedRole = formData.get("expectedRole") as string | null;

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
            // Validate role if expectedRole is provided
            if (expectedRole && devUser.role !== expectedRole) {
              const errorMessage = expectedRole === "admin"
                ? "This login page is for campus admins only. Please use the faculty/office login page if you are office or registrar staff."
                : "This login page is for specific roles only. Please use the appropriate login page for your role.";
              return {
                error: {
                  _form: [errorMessage],
                },
              };
            }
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

      // Validate role if expectedRole is provided
      if (expectedRole && profile.role !== expectedRole) {
        await supabase.auth.signOut();
        const errorMessage = expectedRole === "admin"
          ? "This login page is for campus admins only. Please use the faculty/office login page if you are office or registrar staff."
          : "This login page is for specific roles only. Please use the appropriate login page for your role.";
        return {
          error: {
            _form: [errorMessage],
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

    // Validate role if expectedRole is provided
    if (expectedRole && devUser.role !== expectedRole) {
      const errorMessage = expectedRole === "admin"
        ? "This login page is for campus admins only. Please use the faculty/office login page if you are office or registrar staff."
        : "This login page is for specific roles only. Please use the appropriate login page for your role.";
      return {
        error: {
          _form: [errorMessage],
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

      const adminSupabase = createAdminClient();
      if (!adminSupabase) {
        return { error: { _form: ["Supabase admin client is not configured."] } };
      }

      // Check if staff user exists using service-role client (bypasses RLS before auth)
      const ismisId = Number.parseInt(userId, 10);
      if (Number.isNaN(ismisId)) {
        return { error: { _form: ["Invalid ISMIS ID format."] } };
      }

      const { data: staffUser, error: staffError } = await adminSupabase
        .from("staff_users")
        .select("*")
        .eq("ismis_id", ismisId)
        .eq("status", "active")
        .maybeSingle();

      if (staffUser) {
        // If staff user has auth_user_id, try Supabase auth
        if (staffUser.auth_user_id) {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: userId.includes("@") ? userId : `${userId}@bisu.local`,
            password,
          });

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
