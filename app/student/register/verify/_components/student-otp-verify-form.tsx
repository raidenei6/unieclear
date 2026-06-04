"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Card } from "@/components/shared/eclearance/Card";
import { Input } from "@/components/shared/eclearance/Input";
import { Button } from "@/components/shared/eclearance/Button";
import { verifyOTPAndCreateAccount } from "@/lib/actions/student-registration-actions";

async function verifyAction(_prev: unknown, formData: FormData) {
  return verifyOTPAndCreateAccount(formData);
}

export function StudentOTPVerifyForm({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    const loadParams = async () => {
      const resolvedParams = await searchParams;
      const sid = resolvedParams.studentId;
      const em = resolvedParams.email;
      
      if (!sid || !em) {
        router.push("/student/register");
        return;
      }
      
      setStudentId(sid);
      setEmail(em);
    };
    
    loadParams();
  }, [searchParams, router]);

  const [state, formAction, isPending] = useActionState(verifyAction, null);

  const formError =
    state && typeof state === "object" && "error" in state
      ? (state.error as { _form?: string[] })._form?.[0]
      : undefined;

  const fieldErrors =
    state && typeof state === "object" && "error" in state
      ? (state.error as Record<string, string[]>)
      : {};

  if (!studentId || !email) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-primary rounded-2xl mb-4">
            <ShieldCheck className="w-10 h-10 text-primary-foreground" />
          </div>
          <h1 className="font-heading text-2xl font-semibold mb-2">
            Verify Your Email
          </h1>
          <p className="text-muted-foreground">
            Enter the 6-digit code sent to {email}
          </p>
        </div>

        <Card>
          <form action={formAction} className="space-y-4">
            <input type="hidden" name="studentId" value={studentId} />
            <input type="hidden" name="email" value={email} />

            {formError && (
              <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
                <p className="text-sm text-destructive text-center">{formError}</p>
              </div>
            )}

            <div>
              <label htmlFor="otpCode" className="block text-sm mb-2">
                Verification Code *
              </label>
              <Input
                id="otpCode"
                name="otpCode"
                type="text"
                placeholder="Enter 6-digit code"
                maxLength={6}
                pattern="[0-9]{6}"
                required
                disabled={isPending}
                className="text-center text-2xl tracking-widest"
              />
              {fieldErrors.otpCode && (
                <p className="text-sm text-destructive mt-1">{fieldErrors.otpCode[0]}</p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? "Verifying..." : "Verify & Create Account"}
            </Button>
          </form>
        </Card>

        <div className="text-center mt-6">
          <p className="text-sm text-muted-foreground">
            Didn't receive the code?{" "}
            <button
              type="button"
              onClick={() => router.push("/student/register")}
              className="text-primary hover:underline"
            >
              Request new code
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
