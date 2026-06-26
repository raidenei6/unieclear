"use client";

import { useActionState, useState } from "react";
import { GraduationCap, Eye, EyeOff } from "lucide-react";
import { signIn } from "@/lib/actions/auth-actions";
import { Card } from "@/components/shared/eclearance/Card";
import { Input } from "@/components/shared/eclearance/Input";
import { Button } from "@/components/shared/eclearance/Button";
import { BisuLoadingSpinner } from "@/components/shared/eclearance/BisuLoadingSpinner";

// Unified staff login: office, registrar, and admin sign in here. Super admins
// are intentionally excluded — they must use /super-admin. No expectedRole is
// passed, so signIn accepts whichever (non super-admin) role resolves.
// Rendered at the base URL "/".
async function loginAction(_prev: unknown, formData: FormData) {
  formData.append("blockSuperAdmin", "true");
  return signIn(formData);
}

export function StaffLoginForm() {
  const [state, formAction, isPending] = useActionState(loginAction, null);
  const [showPassword, setShowPassword] = useState(false);

  const formError =
    state && typeof state === "object" && "error" in state
      ? (state.error as { _form?: string[] })._form?.[0]
      : undefined;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {isPending ? (
          <BisuLoadingSpinner />
        ) : (
          <>
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-primary rounded-2xl mb-4">
                <GraduationCap className="w-10 h-10 text-primary-foreground" />
              </div>
              <h1 className="font-heading text-2xl font-semibold mb-2">
                BISU E-Clearance System
              </h1>
              <p className="text-muted-foreground">
                Bohol Island State University
              </p>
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
                    autoComplete="off"
                    required
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Office/Registrar: ISMIS ID · Admin: Admin ID
                  </p>
                </div>

                <div>
                  <label className="block text-sm mb-2">Password</label>
                  <div className="relative">
                    <Input
                      name="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      required
                      className="pr-10 [&::-ms-reveal]:hidden [&::-webkit-credentials-auto-fill-button]:hidden"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? (
                        <EyeOff className="w-5 h-5" />
                      ) : (
                        <Eye className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={isPending}>
                  {isPending ? "Signing in..." : "Sign In"}
                </Button>
              </form>
            </Card>

            <p className="text-center text-xs text-muted-foreground mt-6">
              Bohol Island State University © 2026
            </p>
          </>
        )}
      </div>
    </div>
  );
}
