"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { User } from "lucide-react";
import { Card } from "@/components/shared/eclearance/Card";
import { Input } from "@/components/shared/eclearance/Input";
import { Button } from "@/components/shared/eclearance/Button";
import { loginExecutiveBoard } from "@/lib/actions/executive-board-auth";
import { BisuLoadingSpinner } from "@/components/shared/eclearance/BisuLoadingSpinner";

async function loginAction(_prev: unknown, formData: FormData) {
  const ismisId = formData.get("ismisId") as string;
  const password = formData.get("password") as string;
  
  return await loginExecutiveBoard({ ismisId, password });
}

export function ExecutiveBoardLoginForm() {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(loginAction, null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (state && typeof state === "object") {
      if (state.success) {
        setIsSuccess(true);
        router.push("/executive-board/dashboard");
      } else {
        setErrorMessage(state.message);
      }
    }
  }, [state, router]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {isPending || isSuccess ? (
          <BisuLoadingSpinner />
        ) : (
          <>
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-primary rounded-2xl mb-4">
                <User className="w-10 h-10 text-primary-foreground" />
              </div>
              <h1 className="font-heading text-2xl font-semibold mb-2">
                BISU E-Clearance System
              </h1>
              <p className="text-muted-foreground">Executive Board Login</p>
            </div>

            <Card>
              <form action={formAction} className="space-y-4">
                {errorMessage && (
                  <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
                    <p className="text-sm text-destructive text-center">{errorMessage}</p>
                  </div>
                )}

                <div>
                  <label htmlFor="ismisId" className="block text-sm mb-2">
                    ISMIS ID *
                  </label>
                  <Input
                    id="ismisId"
                    name="ismisId"
                    type="text"
                    placeholder="Enter your ISMIS ID"
                    required
                    disabled={isPending}
                  />
                </div>

                <div>
                  <label htmlFor="password" className="block text-sm mb-2">
                    Password *
                  </label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    placeholder="Enter your password"
                    required
                    disabled={isPending}
                  />
                </div>

                <Button type="submit" className="w-full" disabled={isPending}>
                  {isPending ? "Logging in..." : "Login"}
                </Button>
              </form>
            </Card>

            <div className="text-center mt-6">
              <p className="text-sm text-muted-foreground">
                <a href="/" className="text-primary hover:underline">
                  Back to Home
                </a>
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
