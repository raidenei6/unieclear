"use client";

import { useActionState } from "react";
import { GraduationCap } from "lucide-react";
import { Card } from "@/components/shared/eclearance/Card";
import { Input } from "@/components/shared/eclearance/Input";
import { Button } from "@/components/shared/eclearance/Button";
import { studentSignIn } from "@/lib/actions/student-auth-actions";
import Link from "next/link";

type ActionResult = {
  error?: { _form?: string[] };
  success?: boolean;
  needsRegister?: boolean;
};

async function loginAction(_prev: ActionResult, formData: FormData) {
  return studentSignIn(formData);
}

export function StudentLoginForm() {
  const [state, formAction, isPending] = useActionState<ActionResult, FormData>(loginAction, {} as ActionResult);

  const formError = state?.error?._form?.[0];

  if (state?.needsRegister) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-primary rounded-2xl mb-4">
              <GraduationCap className="w-10 h-10 text-primary-foreground" />
            </div>
            <h1 className="font-heading text-2xl font-semibold mb-2">
              Student Registration Required
            </h1>
            <p className="text-muted-foreground">Bohol Island State University</p>
          </div>

          <Card>
            <div className="p-6 space-y-4">
              <p className="text-sm text-muted-foreground text-center">
                You don't have an account yet. Please register first to access the student dashboard.
              </p>
              <Link href="/register" className="block">
                <Button className="w-full">Register Your Account</Button>
              </Link>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-primary rounded-2xl mb-4">
            <GraduationCap className="w-10 h-10 text-primary-foreground" />
          </div>
          <h1 className="font-heading text-2xl font-semibold mb-2">
            Student Login
          </h1>
          <p className="text-muted-foreground">Bohol Island State University</p>
        </div>

        <Card>
          <form action={formAction} className="space-y-4 p-6">
            {formError && (
              <p className="text-sm text-error text-center">{formError}</p>
            )}

            <div>
              <label className="block text-sm mb-2">School ID</label>
              <Input
                name="studentId"
                type="text"
                placeholder="Enter your School ID"
                required
              />
            </div>

            <div>
              <label className="block text-sm mb-2">BISU Email</label>
              <Input
                name="email"
                type="email"
                placeholder="your.email@bisu.edu.ph"
                required
              />
            </div>

            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? "Signing in..." : "Sign In"}
            </Button>
          </form>
        </Card>

        <p className="text-center text-xs text-muted-foreground mt-6">
          Bohol Island State University © 2024
        </p>
      </div>
    </div>
  );
}
