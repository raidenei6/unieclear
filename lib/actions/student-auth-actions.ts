"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { CAMPUS_ID_BY_NAME, ROLES } from "@/lib/constants";
import { logServerError } from "@/lib/logging";
import { SendOtpSchema, VerifyOtpSchema, StudentLoginSchema } from "@/lib/validators/student-auth";

export async function sendStudentOtp(formData: FormData) {
  const parsed = SendOtpSchema.safeParse({
    email: formData.get("email"),
    studentId: formData.get("studentId"),
  });

  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  const { email, studentId } = parsed.data;

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      return { error: { _form: ["Supabase is not configured."] } };
    }

    // Check if student exists in roster
    const schoolIdNum = Number.parseInt(studentId, 10);
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select("school_id, first_name, last_name, campus_id, auth_user_id")
      .eq("school_id", schoolIdNum)
      .eq("status", "active")
      .maybeSingle();

    if (studentError || !student) {
      return { error: { _form: ["Student ID not found in roster. Contact your administrator."] } };
    }

    // Check if student already has an account
    if (student.auth_user_id) {
      return { error: { _form: ["This student already has an account. Please log in instead."] } };
    }

    // Send OTP using Supabase Auth
    const { error: otpError } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false, // Don't create user yet, wait for verification
      },
    });

    if (otpError) {
      return { error: { _form: [`Failed to send verification code: ${otpError.message}`] } };
    }

    return { success: true };
  } catch (error) {
    logServerError("student.sendOtp", error);
    return { error: { _form: ["Failed to send verification code. Please try again."] } };
  }
}

export async function verifyStudentOtp(formData: FormData) {
  const parsed = VerifyOtpSchema.safeParse({
    email: formData.get("email"),
    studentId: formData.get("studentId"),
    code: formData.get("code"),
  });

  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  const { email, studentId, code } = parsed.data;

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      return { error: { _form: ["Supabase is not configured."] } };
    }

    // Verify OTP and create user
    const { data, error: verifyError } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: "email",
    });

    if (verifyError || !data.user) {
      return { error: { _form: ["Invalid or expired verification code."] } };
    }

    // Get student from roster
    const schoolIdNum = Number.parseInt(studentId, 10);
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select("school_id, first_name, last_name, campus_id, c_admin_id")
      .eq("school_id", schoolIdNum)
      .eq("status", "active")
      .maybeSingle();

    if (studentError || !student) {
      return { error: { _form: ["Student ID not found in roster."] } };
    }

    // Update student with auth_user_id
    const { error: updateError } = await supabase
      .from("students")
      .update({ auth_user_id: data.user.id })
      .eq("school_id", schoolIdNum);

    if (updateError) {
      return { error: { _form: ["Failed to create account. Please contact support."] } };
    }

    // Create profile entry
    const { error: profileError } = await supabase
      .from("profiles")
      .insert({
        id: data.user.id,
        school_id: studentId,
        role: ROLES.STUDENT,
        campus_id: student.campus_id,
      });

    if (profileError) {
      console.error("Failed to create profile:", profileError);
    }

    // Set session
    if (data.session) {
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      });

      if (sessionError) {
        return { error: { _form: ["Failed to create session. Please try logging in."] } };
      }
    }

    redirect("/student/dashboard");
  } catch (error) {
    if (error instanceof Error && error.message === "NEXT_REDIRECT") {
      throw error;
    }
    logServerError("student.verifyOtp", error);
    return { error: { _form: ["Verification failed. Please try again."] } };
  }
}

export async function studentSignIn(formData: FormData) {
  const parsed = StudentLoginSchema.safeParse({
    email: formData.get("email"),
    studentId: formData.get("studentId"),
  });

  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  const { email, studentId } = parsed.data;

  try {
    const supabase = createAdminClient();
    if (!supabase) {
      return { error: { _form: ["Supabase is not configured."] } };
    }

    // Check if student exists in roster
    const schoolIdNum = Number.parseInt(studentId, 10);
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select("school_id, first_name, last_name, campus_id, auth_user_id")
      .eq("school_id", schoolIdNum)
      .eq("status", "active")
      .maybeSingle();

    if (studentError || !student) {
      return { error: { _form: ["Student ID not found in roster. Contact your administrator."] } };
    }

    // Check if student has an account
    if (!student.auth_user_id) {
      return { needsRegister: true };
    }

    // Student has an account, verify email matches
    const { data: authUser, error: authError } = await supabase.auth.admin.getUserById(student.auth_user_id);

    if (authError || !authUser.user) {
      return { error: { _form: ["Failed to retrieve account. Please contact support."] } };
    }

    // Verify email matches
    if (authUser.user.email?.toLowerCase() !== email.toLowerCase()) {
      return { error: { _form: ["Email does not match the one registered for this School ID."] } };
    }

    // For existing accounts, use admin client to set a temporary password and sign in
    // This allows direct login without OTP for existing accounts
    const tempPassword = `student_${studentId}_${Date.now()}`;
    
    // Update user with temporary password
    const { error: updateError } = await supabase.auth.admin.updateUserById(
      student.auth_user_id,
      { password: tempPassword }
    );

    if (updateError) {
      return { error: { _form: ["Failed to prepare login. Please try again."] } };
    }

    // Sign in with the temporary password using regular client
    const client = await createClient();
    if (!client) {
      return { error: { _form: ["Supabase is not configured."] } };
    }

    const { data: signInData, error: signInError } = await client.auth.signInWithPassword({
      email,
      password: tempPassword,
    });

    if (signInError || !signInData.session) {
      return { error: { _form: ["Failed to sign in. Please try again."] } };
    }

    redirect("/student/dashboard");
  } catch (error) {
    if (error instanceof Error && error.message === "NEXT_REDIRECT") {
      throw error;
    }
    logServerError("student.signIn", error);
    return { error: { _form: ["Sign in failed. Please try again."] } };
  }
}
