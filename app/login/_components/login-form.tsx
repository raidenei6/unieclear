"use client";

import { useActionState } from "react";
import { GraduationCap } from "lucide-react";
import { signIn } from "@/lib/actions/auth-actions";
import { Card } from "@/components/shared/eclearance/Card";
import { Input } from "@/components/shared/eclearance/Input";
import { Button } from "@/components/shared/eclearance/Button";
import Link from "next/link";

async function loginAction(_prev: unknown, formData: FormData) {
  return signIn(formData);
}

export function LoginForm() {
  const [state, formAction, isPending] = useActionState(loginAction, null);

  const formError =
    state && typeof state === "object" && "error" in state
      ? (state.error as { _form?: string[] })._form?.[0]
      : undefined;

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
          <p className="text-muted-foreground">Bohol Island State University</p>
        </div>

        <Card>
          <form action={formAction} className="space-y-4">
            {formError && (
              <p className="text-sm text-error text-center">{formError}</p>
            )}

            <div>
              <label className="block text-sm mb-2">User ID</label>
              <Input
                name="userId"
                placeholder="ISMIS ID or Admin ID"
                autoComplete="username"
                required
              />
              <p className="text-xs text-muted-foreground mt-1">
                Office/Registrar: ISMIS ID. Admins: Admin ID.
              </p>
            </div>

            <div>
              <label className="block text-sm mb-2">Password</label>
              <Input
                name="password"
                type="password"
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />
            </div>

            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? "Signing in..." : "Sign In"}
            </Button>

            <div className="text-center pt-2">
              <Link
                href="/student/login"
                className="text-sm text-primary hover:underline"
              >
                Student? Sign in here
              </Link>
            </div>
          </form>
        </Card>

        <p className="text-center text-xs text-muted-foreground mt-6">
          Bohol Island State University © 2024
        </p>
      </div>
    </div>
  );
}
