"use client";

import { AdminMagicLinksPanel } from "@/components/shared/eclearance/admin-magic-links-panel";
import type { MagicLinkRow } from "@/lib/magic-link";

interface AdminMagicLinksViewProps {
  initialLinks: MagicLinkRow[];
  assignedCampus: string;
  onDelete: (id: string) => Promise<void>;
  onClearAll: () => Promise<{ removed: number }>;
}

export function AdminMagicLinksView({
  initialLinks,
  assignedCampus,
  onDelete,
  onClearAll,
}: AdminMagicLinksViewProps) {
  return (
    <div className="max-w-[1440px] mx-auto p-8">
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-semibold mb-2">Magic Links</h1>
        <p className="text-muted-foreground">
          Student magic links issued at {assignedCampus}. Copy a link to share it
          manually, or delete links to revoke access.
        </p>
      </div>
      <AdminMagicLinksPanel
        initialLinks={initialLinks}
        onDelete={onDelete}
        onClearAll={onClearAll}
      />
    </div>
  );
}
