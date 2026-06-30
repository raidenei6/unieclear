"use client";

import { useActionState, useState, useEffect } from "react";
import { GraduationCap } from "lucide-react";
import { Card } from "@/components/shared/eclearance/Card";
import { Input } from "@/components/shared/eclearance/Input";
import { Button } from "@/components/shared/eclearance/Button";
import { sendStudentOtp, verifyStudentOtp } from "@/lib/actions/student-auth-actions";
import Link from "next/link";

type Step = "email" | "verify" | "password";

type ActionResult = {
  error?: { _form?: string[]; email?: string[]; studentId?: string[] };
  success?: boolean;
};

async function sendOtpAction(_prev: ActionResult, formData: FormData) {
  return sendStudentOtp(formData);
}

async function verifyOtpAction(_prev: ActionResult, formData: FormData) {
  return verifyStudentOtp(formData);
}

export function StudentRegisterForm() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [studentId, setStudentId] = useState("");

  const [otpState, otpAction, isOtpPending] = useActionState<ActionResult, FormData>(sendOtpAction, {} as ActionResult);
  const [verifyState, verifyAction, isVerifyPending] = useActionState<ActionResult, FormData>(verifyOtpAction, {} as ActionResult);

  const otpError = otpState?.error?._form?.[0];
  const verifyError = verifyState?.error?._form?.[0];

  // Watch for successful OTP sending
  useEffect(() => {
    if (otpState?.success && step === "email") {
      console.log("OTP sent successfully, transitioning to verify page");
      setStep("verify");
    }
  }, [otpState?.success, step]);

  const handleSendOtp = async (formData: FormData) => {
    formData.append("email", email);
    formData.append("studentId", studentId);
    await otpAction(formData);
  };

  const handleVerifyOtp = async (formData: FormData) => {
    formData.append("email", email);
    formData.append("studentId", studentId);
    await verifyAction(formData);
    // Redirect will be handled by server action
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-primary rounded-2xl mb-4">
            <GraduationCap className="w-10 h-10 text-primary-foreground" />
          </div>
          <h1 className="font-heading text-2xl font-semibold mb-2">
            Student Registration
          </h1>
          <p className="text-muted-foreground">Bohol Island State University</p>
        </div>

        <Card>
          {step === "email" && (
            <form action={handleSendOtp} className="space-y-4">
              {otpError && (
                <p className="text-sm text-error text-center">{otpError}</p>
              )}

              <div>
                <label className="block text-sm mb-2">Student ID</label>
                <Input
                  name="studentId"
                  type="text"
                  placeholder="Enter your School ID"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="block text-sm mb-2">BISU Email</label>
                <Input
                  name="email"
                  type="email"
                  placeholder="your.email@bisu.edu.ph"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <Button type="submit" className="w-full" disabled={isOtpPending}>
                {isOtpPending ? "Sending code..." : "Send Verification Code"}
              </Button>
            </form>
          )}

          {step === "verify" && (
            <form action={handleVerifyOtp} className="space-y-4">
              {verifyError && (
                <p className="text-sm text-error text-center">{verifyError}</p>
              )}

              <div className="text-center mb-4">
                <p className="text-sm text-muted-foreground">
                  A verification code has been sent to <strong>{email}</strong>
                </p>
              </div>

              <div>
                <label className="block text-sm mb-2">Verification Code</label>
                <Input
                  name="code"
                  type="text"
                  placeholder="Enter the 6-digit code"
                  maxLength={6}
                  required
                />
              </div>

              <Button type="submit" className="w-full" disabled={isVerifyPending}>
                {isVerifyPending ? "Verifying..." : "Verify & Create Account"}
              </Button>

              <button
                type="button"
                onClick={() => setStep("email")}
                className="w-full text-sm text-muted-foreground hover:text-foreground"
              >
                Back
              </button>
            </form>
          )}
        </Card>

        <div className="text-center pt-4">
          <Link href="/student/login" className="text-sm text-primary hover:underline">
            Already have an account? Sign in
          </Link>
        </div>

        <p className="text-center text-xs text-muted-foreground mt-6">
          Bohol Island State University © 2026
        </p>
      </div>
    </div>
  );
}
