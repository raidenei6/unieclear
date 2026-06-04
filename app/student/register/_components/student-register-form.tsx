"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap } from "lucide-react";
import { Card } from "@/components/shared/eclearance/Card";
import { Input } from "@/components/shared/eclearance/Input";
import { Button } from "@/components/shared/eclearance/Button";
import { initiateStudentRegistration } from "@/lib/actions/student-registration-actions";

async function registerAction(_prev: unknown, formData: FormData) {
  return initiateStudentRegistration(formData);
}

export function StudentRegisterForm() {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(registerAction, null);

  const formError =
    state && typeof state === "object" && "error" in state
      ? (state.error as { _form?: string[] })._form?.[0]
      : undefined;

  const fieldErrors =
    state && typeof state === "object" && "error" in state
      ? (state.error as Record<string, string[]>)
      : {};

  // Redirect to verification page when OTP is sent successfully
  useEffect(() => {
    if (state?.success) {
      const formElement = document.querySelector("form") as HTMLFormElement;
      if (formElement) {
        const studentId = (formElement.elements.namedItem("studentId") as HTMLInputElement)?.value;
        const email = (formElement.elements.namedItem("email") as HTMLInputElement)?.value;
        if (studentId && email) {
          router.push(`/student/register/verify?studentId=${encodeURIComponent(studentId)}&email=${encodeURIComponent(email)}`);
        }
      }
    }
  }, [state, router]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-primary rounded-2xl mb-4">
            <GraduationCap className="w-10 h-10 text-primary-foreground" />
          </div>
          <h1 className="font-heading text-2xl font-semibold mb-2">
            BISU E-Clearance System
          </h1>
          <p className="text-muted-foreground">Bohol Island State University - Student Registration</p>
        </div>

        <Card>
          <form action={formAction} className="space-y-4">
            {formError && (
              <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
                <p className="text-sm text-destructive text-center">{formError}</p>
              </div>
            )}

            <div>
              <label htmlFor="studentId" className="block text-sm mb-2">
                Student ID *
              </label>
              <Input
                id="studentId"
                name="studentId"
                type="text"
                placeholder="Enter your student ID"
                required
                disabled={isPending}
              />
              {fieldErrors.studentId && (
                <p className="text-sm text-destructive mt-1">{fieldErrors.studentId[0]}</p>
              )}
            </div>

            <div>
              <label htmlFor="email" className="block text-sm mb-2">
                Email Address *
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="Enter your email address"
                required
                disabled={isPending}
              />
              {fieldErrors.email && (
                <p className="text-sm text-destructive mt-1">{fieldErrors.email[0]}</p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? "Sending OTP..." : "Send Verification Code"}
            </Button>
          </form>
        </Card>

        <div className="text-center mt-6">
          <p className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <a href="/student/login" className="text-primary hover:underline">
              Login here
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
