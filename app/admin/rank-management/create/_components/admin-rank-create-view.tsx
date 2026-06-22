"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
import { createRank } from "@/lib/actions/admin-rank-actions";

interface AdminRankCreateViewProps {
  assignedCampus: string;
}

export function AdminRankCreateView({ assignedCampus }: AdminRankCreateViewProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    rank_key: "",
    title: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.rank_key.trim()) {
      setFormError("Rank key is required.");
      return;
    }
    if (!formData.title.trim()) {
      setFormError("Title is required.");
      return;
    }

    setIsSubmitting(true);
    try {
      await createRank({
        rank_key: formData.rank_key,
        title: formData.title,
      });
      router.push("/admin/rank-management");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Failed to create rank.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-8">
      <div className="mb-8">
        <Button
          variant="outline"
          onClick={() => router.back()}
          className="mb-4"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
        <h1 className="font-heading text-2xl font-semibold mb-2">Add Rank</h1>
        <p className="text-muted-foreground">
          Create a new rank for {assignedCampus}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>New Rank</CardTitle>
        </CardHeader>
        <CardContent>
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 mb-4">
              <p className="text-sm text-red-800 font-medium">{formError}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm mb-2">Rank Key *</label>
              <Input
                value={formData.rank_key}
                onChange={(e) => setFormData({ ...formData, rank_key: e.target.value })}
                placeholder="e.g. senior"
                required
              />
              <p className="text-xs text-muted-foreground mt-1">
                A unique identifier for this rank (e.g., senior, junior, lead)
              </p>
            </div>

            <div>
              <label className="block text-sm mb-2">Title *</label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Senior"
                required
              />
              <p className="text-xs text-muted-foreground mt-1">
                The display name for this rank (e.g., Senior, Junior, Lead)
              </p>
            </div>

            <div className="flex gap-3 pt-4 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  "Creating..."
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Create Rank
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
