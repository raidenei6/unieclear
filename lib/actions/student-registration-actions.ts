"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { ROLES } from "@/lib/constants";
import { logServerError } from "@/lib/logging";
import { z } from "zod";

const StudentRegistrationSchema = z.object({
  studentId: z.string().min(1, "Student ID is required"),
  email: z.string().email("Invalid email address"),
});

export async function initiateStudentRegistration(formData: FormData) {
  const parsed = StudentRegistrationSchema.safeParse({
    studentId: formData.get("studentId"),
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  const { studentId, email } = parsed.data;

  try {
    console.log("Starting student registration for:", studentId, email);
    
    const adminSupabase = createAdminClient();
    if (!adminSupabase) {
      return { error: { _form: ["Database is not configured."] } };
    }

    // Parse studentId to number
    const schoolIdNum = Number.parseInt(studentId, 10);
    if (isNaN(schoolIdNum)) {
      return { error: { _form: ["Invalid student ID format."] } };
    }

    // Check if student exists in the roster
    console.log("Checking student in roster...");
    const { data: student, error: studentError } = await adminSupabase
      .from("students")
      .select("*")
      .eq("school_id", schoolIdNum)
      .eq("status", "active")
      .maybeSingle();

    if (studentError) {
      console.error("Student check error:", studentError);
      logServerError("studentRegistration.checkStudent", studentError);
      return { error: { _form: ["Failed to verify student record."] } };
    }

    if (!student) {
      return { error: { _form: ["Student ID not found in the roster. Please contact your administrator."] } };
    }

    console.log("Student found:", student.school_id);

    // Check if student already has an account
    console.log("Checking existing account...");
    if (student.auth_user_id) {
      return { error: { _form: ["This student ID already has an account. Please login instead."] } };
    }

    // Generate OTP code (6 digits)
    const otpCode = Math.floor(Math.random() * 1000000)
      .toString()
      .padStart(6, "0");
    
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes expiry

    console.log("Creating OTP code for student:", schoolIdNum);
    // Store OTP code in database
    const { error: otpError } = await adminSupabase
      .from("otp_codes")
      .insert({
        student_id: schoolIdNum,
        email: email,
        code: otpCode,
        expires_at: expiresAt,
      });

    if (otpError) {
      console.error("OTP creation error:", otpError);
      logServerError("studentRegistration.createOtp", otpError);
      return { error: { _form: [
        `Failed to generate verification code: ${otpError.message || 'Unknown error'}`
      ] } };
    }

    // TODO: Send OTP code via email (implement email service)
    // For now, log it for development
    console.log(`OTP Code for ${email}: ${otpCode}`);

    // Return success and redirect info
    return { 
      success: true,
      message: "Verification code sent to your email. Please check your inbox.",
    };
  } catch (error) {
    if (error instanceof Error && error.message === "NEXT_REDIRECT") {
      throw error;
    }
    console.error("Registration error:", error);
    logServerError("studentRegistration.initiate", error);
    return { error: { _form: ["Registration failed. Please try again."] } };
  }
}

export async function verifyOTPAndCreateAccount(formData: FormData) {
  const otpCode = formData.get("otpCode") as string;
  const studentId = formData.get("studentId") as string;
  const email = formData.get("email") as string;

  if (!otpCode || !studentId || !email) {
    return { error: { _form: ["Missing required fields."] } };
  }

  try {
    const adminSupabase = createAdminClient();
    if (!adminSupabase) {
      return { error: { _form: ["Database is not configured."] } };
    }

    // Verify OTP code
    const schoolIdNum = Number.parseInt(studentId, 10);
    if (isNaN(schoolIdNum)) {
      return { error: { _form: ["Invalid student ID format."] } };
    }

    const { data: otpRecord, error: otpError } = await adminSupabase
      .from("otp_codes")
      .select("*")
      .eq("student_id", schoolIdNum)
      .eq("email", email)
      .eq("code", otpCode)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();

    if (otpError || !otpRecord) {
      return { error: { _form: ["Invalid or expired verification code."] } };
    }

    // Delete the used OTP
    await adminSupabase
      .from("otp_codes")
      .delete()
      .eq("id", otpRecord.id);

    // Get student information from roster
    const { data: student, error: studentError } = await adminSupabase
      .from("students")
      .select("*")
      .eq("school_id", schoolIdNum)
      .single();

    if (studentError || !student) {
      return { error: { _form: ["Student record not found."] } };
    }

    // Create a Supabase Auth user
    const { data: authData, error: createUserError } = await adminSupabase.auth.admin.createUser({
      email: email,
      email_confirm: true, // Auto-confirm email since they verified via OTP
    });

    if (createUserError || !authData.user) {
      logServerError("studentRegistration.createAuthUser", createUserError);
      return { error: { _form: ["Failed to create account record."] } };
    }

    // Create profile record linked to the auth user
    const { error: profileError } = await adminSupabase
      .from("profiles")
      .insert({
        id: authData.user.id,
        login_id: studentId,
        role: ROLES.STUDENT,
        campus_id: student.campus_id,
      });

    if (profileError) {
      logServerError("studentRegistration.createProfile", profileError);
      return { error: { _form: ["Failed to create profile record."] } };
    }

    // Update students table to link auth user and mark as registered
    const { error: updateError } = await adminSupabase
      .from("students")
      .update({ auth_user_id: authData.user.id, has_account: true })
      .eq("school_id", schoolIdNum);

    if (updateError) {
      logServerError("studentRegistration.updateStudent", updateError);
      // This is not critical, so we'll continue
    }

    redirect("/student/login");
  } catch (error) {
    if (error instanceof Error && error.message === "NEXT_REDIRECT") {
      throw error;
    }
    logServerError("studentRegistration.verify", error);
    return { error: { _form: ["Verification failed. Please try again."] } };
  }
}
