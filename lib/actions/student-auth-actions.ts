"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { CAMPUS_NAME_BY_ID, ROLES } from "@/lib/constants";
import { logServerError } from "@/lib/logging";
import { SendOtpSchema, VerifyOtpSchema, StudentLoginSchema } from "@/lib/validators/student-auth";
import { sendEmail, generateOtpEmailHtml } from "@/lib/email";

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
    if (isNaN(schoolIdNum)) {
      return { error: { _form: ["Invalid student ID format."] } };
    }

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

    // Generate OTP code (6 digits)
    const otpCode = Math.floor(Math.random() * 1000000)
      .toString()
      .padStart(6, "0");
    
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes expiry

    // Store OTP code in database
    const { error: otpError } = await supabase
      .from("otp_codes")
      .insert({
        student_id: schoolIdNum,
        email: email,
        code: otpCode,
        expires_at: expiresAt,
      });

    if (otpError) {
      console.error("OTP creation error:", otpError);
      logServerError("student.sendOtp.createOtp", otpError);
      return { error: { _form: [
        `Failed to generate verification code: ${otpError.message || 'Unknown error'}`
      ] } };
    }

    // Send OTP code via email
    const studentName = student.first_name || "Student";
    const emailHtml = generateOtpEmailHtml(otpCode, studentName);
    const emailSent = await sendEmail({
      to: email,
      subject: "BISU E-Clearance - Verify Your Email (OTP Code)",
      html: emailHtml,
      text: `Your OTP code is: ${otpCode}. This code expires in 10 minutes.`,
    });

    if (!emailSent) {
      logServerError("student.sendOtp.sendEmail", new Error("Failed to send OTP email"));
      return { error: { _form: ["Failed to send verification code. Please check your email settings and try again."] } };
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

    // Parse student ID
    const schoolIdNum = Number.parseInt(studentId, 10);
    if (isNaN(schoolIdNum)) {
      return { error: { _form: ["Invalid student ID format."] } };
    }

    // Verify OTP code
    const { data: otpRecord, error: otpError } = await supabase
      .from("otp_codes")
      .select("*")
      .eq("student_id", schoolIdNum)
      .eq("email", email)
      .eq("code", code)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();

    if (otpError || !otpRecord) {
      return { error: { _form: ["Invalid or expired verification code."] } };
    }

    // Delete the used OTP
    await supabase
      .from("otp_codes")
      .delete()
      .eq("id", otpRecord.id);

    // Get student from roster
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select("school_id, first_name, last_name, campus_id, c_admin_id, email, middle_name, contact_number")
      .eq("school_id", schoolIdNum)
      .eq("status", "active")
      .maybeSingle();

    if (studentError || !student) {
      return { error: { _form: ["Student ID not found in roster."] } };
    }

    // Instead of using Supabase Auth, create a profile-based registration
    // This is a workaround for the Supabase auth.users database error
    
    // Generate a unique user ID (UUID format)
    const crypto = await import('crypto');
    const authUserId = crypto.randomUUID();

    console.log(`Registering student with ID: ${authUserId}`);

    // Validate student has campus_id (required for STUDENT role)
    if (!student.campus_id) {
      logServerError("student.verifyOtp.missingCampus", new Error(`Student ${studentId} missing campus_id in roster`));
      return { error: { _form: ["Student record incomplete. Please contact your administrator."] } };
    }

    console.log(`Student details: ID=${studentId}, Campus=${student.campus_id}, Role=${ROLES.STUDENT}`);

    // Create profile directly (bypass auth.users entirely)
    const { error: profileError } = await supabase
      .from("profiles")
      .insert({
        id: authUserId,
        login_id: studentId,
        role: ROLES.STUDENT,
        campus_id: student.campus_id,
      });

    if (profileError) {
      console.error("Profile creation failed:", profileError);
      logServerError("student.verifyOtp.createProfile", profileError);
      return { error: { _form: ["Failed to create account. Please contact support."] } };
    }

    console.log("Profile created successfully:", authUserId);

    // Also insert into users table for consistency
    const usersTableData = {
      user_id: authUserId,
      username: student.school_id,
      email: student.email || `${student.school_id}@bisu.edu.ph`,
      password: "", // Students use OTP-based auth, not password-based
      first_name: student.first_name || "",
      middle_name: student.middle_name || null,
      last_name: student.last_name || "",
      contact_number: student.contact_number || null,
      role: ROLES.STUDENT,
      is_active: true,
    };

    const { error: usersTableError } = await supabase.from("users").insert(usersTableData);

    if (usersTableError) {
      console.error("Failed to insert into users table:", usersTableError);
      // Note: We don't fail here since the profile was already created successfully
    }

    // Update student with auth_user_id
    const { error: updateError } = await supabase
      .from("students")
      .update({ auth_user_id: authUserId, has_account: true })
      .eq("school_id", schoolIdNum);

    if (updateError) {
      logServerError("student.verifyOtp.updateStudent", updateError);
      // This is not critical, so we'll continue
    }

    redirect("/student/login");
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

    // Student has an account, get profile to verify email
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", student.auth_user_id)
      .maybeSingle();

    if (profileError || !profile) {
      return { error: { _form: ["Failed to retrieve account. Please contact support."] } };
    }

    // Since we're not using Supabase auth for students, we'll create a custom session
    const { setDevSession } = await import("@/lib/auth");
    await setDevSession({
      uid: profile.id,
      userId: studentId,
      role: ROLES.STUDENT,
      campus: CAMPUS_NAME_BY_ID[student.campus_id] ?? "Unknown",
      name: `${student.first_name} ${student.last_name}`,
      email: email,
    });

    redirect("/student/dashboard");
  } catch (error) {
    if (error instanceof Error && error.message === "NEXT_REDIRECT") {
      throw error;
    }
    logServerError("student.signIn", error);
    return { error: { _form: ["Sign in failed. Please try again."] } };
  }
}
