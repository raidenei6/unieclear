"use client";

import { useState, useTransition } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/shared/eclearance/Card";
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
import { changeOfficePassword } from "@/lib/actions/office-profile-actions";

interface OfficeProfileViewProps {
  userId: string;
  email: string;
}

export function OfficeProfileView({ userId, email }: OfficeProfileViewProps) {
  const [isPending, startTransition] = useTransition();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("All fields are required");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New password and confirm password do not match");
      return;
    }

    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters long");
      return;
    }

    startTransition(async () => {
      try {
        const result = await changeOfficePassword({
          currentPassword,
          newPassword,
        });

        if (result.error) {
          setError(result.error);
        } else {
          setSuccess("Password changed successfully");
          setCurrentPassword("");
          setNewPassword("");
          setConfirmPassword("");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to change password");
      }
    });
  };

  return (
    <div className="p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold text-[#330070] mb-6">Profile</h1>

        <Card>
          <CardHeader>
            <CardTitle>Account Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#4a4452] mb-2">
                User ID
              </label>
              <Input value={userId} disabled className="bg-gray-100" />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#4a4452] mb-2">
                Email
              </label>
              <Input value={email} disabled className="bg-gray-100" />
            </div>
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Change Password</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
                  {error}
                </div>
              )}
              {success && (
                <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-800">
                  {success}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-[#4a4452] mb-2">
                  Current Password
                </label>
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  disabled={isPending}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#4a4452] mb-2">
                  New Password
                </label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  disabled={isPending}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#4a4452] mb-2">
                  Confirm New Password
                </label>
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  disabled={isPending}
                />
              </div>
              <Button
                type="submit"
                disabled={isPending}
                className="w-full bg-[#4b1d8f] text-white hover:bg-[#3a175f]"
              >
                {isPending ? "Changing Password..." : "Change Password"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
