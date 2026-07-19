"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcrypt";
import {
  clearSession,
  getSession,
  isSupabaseConfigured,
  setDevSession,
} from "@/lib/auth";
import { CAMPUS_ID_BY_NAME, CAMPUS_NAME_BY_ID, ROLE_HOME, ROLES } from "@/lib/constants";
import { findDevUser } from "@/lib/dev-user-registry";
import { logServerError } from "@/lib/logging";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { checkUserSystemAccess } from "@/lib/supabase/queries";
import { resolveUserProfile } from "@/lib/user-profile";
import { LoginSchema } from "@/lib/validators/auth";
import type { DevAccount } from "@/lib/dev-user-registry";
import type { SessionUser } from "@/types/eclearance";

// Shown when an authenticated account has no E-Clearance (UECS) system access —
// i.e. the user exists and may use other BISU systems, but is "not for clearance".
const NOT_FOR_CLEARANCE_MESSAGE =
  "This account is not part of the E-Clearance System (UECS). You may have access to other BISU systems, but not clearance. Please contact your administrator to request E-Clearance access.";

/**
 * Whether the resolved user is allowed into the E-Clearance System. Super admins
 * oversee every campus and are always allowed; everyone else must hold a UECS
 * `system_access` grant for their campus. Unlike the old inline check, this never
 * silently lets a user through when the campus/id can't be resolved.
 */
async function hasClearanceAccess(profile: SessionUser): Promise<boolean> {
  // Super admins and campus admins don't need system access check
  if (profile.role === ROLES.SUPER_ADMIN || profile.role === ROLES.ADMIN) return true;

  const campusId = CAMPUS_ID_BY_NAME[profile.campus];
  if (!campusId) return false;

  const userId = Number.parseInt(profile.userId, 10);
  if (Number.isNaN(userId)) return false;

  const userType = profile.role === ROLES.STUDENT ? "student" : "staff";
  return checkUserSystemAccess(userId, userType, "uecs", campusId);
}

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
  // The unified staff login (office/admin) sets this so super admins are kept
  // out of that page — they must sign in at /super-admin.
  const blockSuperAdmin = formData.get("blockSuperAdmin") === "true";

  try {
    // Super admins sign in by email. Reject them on the unified staff login.
    if (userId.includes("@") && blockSuperAdmin) {
      return {
        error: {
          _form: ["Super admins must sign in at /super-admin."],
        },
      };
    }

    // Check if this is a super admin login (email format)
    if (userId.includes("@")) {
      const adminSupabase = createAdminClient();
      if (!adminSupabase) {
        return { error: { _form: ["Database is not configured."] } };
      }

      // Check super_admins table for email first
      const { data: superAdmin, error: superAdminError } = await adminSupabase
        .from("super_admins")
        .select("*")
        .eq("email", userId)
        .eq("status", "active")
        .maybeSingle();

      if (superAdminError) {
        logServerError("auth.signIn.superAdmin", superAdminError);
        return { error: { _form: ["Failed to verify super admin credentials."] } };
      }

      if (superAdmin) {
        // Verify password using bcrypt compare
        const passwordMatch = await bcrypt.compare(password, superAdmin.password);
        if (!passwordMatch) {
          return { error: { _form: ["Invalid login credentials."] } };
        }

        // Create session for super admin
        await setDevSession({
          uid: superAdmin.admin_id,
          userId: superAdmin.admin_id,
          role: ROLES.SUPER_ADMIN,
          campus: "All Campuses",
          name: `${superAdmin.first_name} ${superAdmin.last_name}`,
          email: superAdmin.email,
        });
        redirect(ROLE_HOME[ROLES.SUPER_ADMIN]);
      }
    }

    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      if (!supabase) {
        return { error: { _form: ["Supabase is not configured."] } };
      }

      // Staff (office/registrar) sign in with their numeric ISMIS ID. Their auth
      // account may have been created with a real email rather than the synthetic
      // "<id>@bisu.local", so resolve the stored email by ISMIS ID first. Falling
      // back to the synthetic address keeps accounts created without an email working.
      let loginEmail = userId.includes("@") ? userId : `${userId}@bisu.local`;
      if (!userId.includes("@")) {
        const ismisId = Number.parseInt(userId, 10);
        if (!Number.isNaN(ismisId)) {
          const adminSupabase = createAdminClient();
          if (adminSupabase) {
            const { data: user } = await adminSupabase
              .from("users")
              .select("email")
              .eq("ismis_id", ismisId)
              .maybeSingle();
            if (user?.email) {
              loginEmail = user.email;
            }
          }
        }
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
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

      // The user must be part of the E-Clearance System (UECS). If not, sign
      // them back out and tell them they're not for clearance.
      if (!(await hasClearanceAccess(profile))) {
        await supabase.auth.signOut();
        return { error: { _form: [NOT_FOR_CLEARANCE_MESSAGE] } };
      }

      // Validate role if expectedRole is provided. A multi-role user passes as
      // long as ANY of their roles matches the page's expected role.
      if (expectedRole && !(profile.roles as string[]).includes(expectedRole)) {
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

      // When a role-specific login matched, land the user on that role's
      // dashboard rather than their default primary role.
      if (expectedRole && (profile.roles as string[]).includes(expectedRole)) {
        redirect(ROLE_HOME[expectedRole as keyof typeof ROLE_HOME]);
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

      const { data: user, error: userError } = await adminSupabase
        .from("users")
        .select("*")
        .eq("ismis_id", ismisId)
        .eq("is_active", true)
        .maybeSingle();

      if (user) {
        // If user has auth_user_id, try Supabase auth
        if (user.auth_user_id) {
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

            // The user must be part of the E-Clearance System (UECS).
            if (!(await hasClearanceAccess(profile))) {
              await supabase.auth.signOut();
              return { error: { _form: [NOT_FOR_CLEARANCE_MESSAGE] } };
            }

            // Only allow office and registrar roles. A multi-role user qualifies
            // if EITHER role is present, not just their primary.
            const hasStaffRole =
              (profile.roles as string[]).includes(ROLES.OFFICE) ||
              (profile.roles as string[]).includes(ROLES.REGISTRAR);
            if (!hasStaffRole) {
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
          // User exists but no auth_user_id - this is a dev account fallback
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

export async function signInStudent(formData: FormData) {
  const studentId = formData.get("studentId") as string;
  const email = formData.get("email") as string;

  if (!studentId || !email) {
    return { error: { _form: ["Student ID and email are required."] } };
  }

  try {
    const adminSupabase = createAdminClient();
    if (!adminSupabase) {
      return { error: { _form: ["Database is not configured."] } };
    }

    // Check if student exists in the roster
    const { data: student, error: studentError } = await adminSupabase
      .from("students")
      .select("*")
      .eq("school_id", studentId)
      .maybeSingle();

    if (studentError) {
      logServerError("auth.signInStudent.checkStudent", studentError);
      return { error: { _form: ["Failed to verify student record."] } };
    }

    if (!student) {
      return { error: { _form: ["Student ID not found in the roster. Please contact your administrator."] } };
    }

    // Check if student has an account
    const { data: authUser, error: authError } = await adminSupabase
      .from("auth_users")
      .select("*")
      .eq("student_id", studentId)
      .eq("email", email)
      .maybeSingle();

    if (authError) {
      logServerError("auth.signInStudent.checkAuth", authError);
      return { error: { _form: ["Failed to check account status."] } };
    }

    if (!authUser) {
      // Student doesn't have an account, redirect to registration
      return { redirect: `/student/register?studentId=${encodeURIComponent(studentId)}&email=${encodeURIComponent(email)}` };
    }

    // Student has an account, create a custom session
    // Since students don't use Supabase auth, we create a session directly
    const { setDevSession } = await import("@/lib/auth");
    await setDevSession({
      uid: authUser.id,
      userId: studentId,
      role: ROLES.STUDENT,
      campus: CAMPUS_NAME_BY_ID[student.campus_id] ?? "Unknown",
      name: `${student.first_name} ${student.last_name}`,
      email: email,
    });

    redirect(ROLE_HOME[ROLES.STUDENT]);
  } catch (error) {
    if (error instanceof Error && error.message === "NEXT_REDIRECT") {
      throw error;
    }
    logServerError("auth.signInStudent", error);
    return { error: { _form: ["Login failed. Please try again."] } };
  }
}

export async function signOut() {
  const session = await getSession();
  const role = session?.role;
  await clearSession();

  // Redirect to the appropriate login page. Office/registrar/admin all share
  // the base URL "/"; super admins and students have their own login pages.
  if (role === ROLES.SUPER_ADMIN) {
    redirect("/super-admin");
  } else if (role === ROLES.STUDENT) {
    redirect("/student/login");
  } else {
    redirect("/");
  }
}
