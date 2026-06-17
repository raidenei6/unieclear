"use client";

import { useEffect, useState, useTransition } from "react";
import { Search, Trash2, AlertTriangle, Copy, Check } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shared/eclearance/Table";
import { Input } from "@/components/shared/eclearance/Input";
import { Button } from "@/components/shared/eclearance/Button";
import { Badge } from "@/components/shared/eclearance/Badge";
import { Pagination } from "@/components/shared/eclearance/Pagination";
import type { MagicLinkRow } from "@/lib/magic-link";

interface AdminMagicLinksPanelProps {
  initialLinks: MagicLinkRow[];
  onDelete: (id: string) => Promise<void>;
  onClearAll: () => Promise<{ removed: number }>;
}

const STATUS_VARIANT: Record<
  MagicLinkRow["status"],
  "active" | "pending" | "inactive"
> = {
  active: "active",
  used: "pending",
  expired: "inactive",
};

export function AdminMagicLinksPanel({
  initialLinks,
  onDelete,
  onClearAll,
}: AdminMagicLinksPanelProps) {
  const [links, setLinks] = useState(initialLinks);
  const [query, setQuery] = useState("");
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setLinks(initialLinks);
  }, [initialLinks]);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? links.filter(
        (l) =>
          l.schoolId.toLowerCase().includes(q) ||
          l.studentName.toLowerCase().includes(q) ||
          l.email.toLowerCase().includes(q)
      )
    : links;

  const PAGE_SIZE = 5;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedLinks = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  // Reset to first page when the search query changes.
  useEffect(() => {
    setPage(1);
  }, [query]);

  const handleCopy = async (link: MagicLinkRow) => {
    try {
      await navigator.clipboard.writeText(link.url);
      setCopiedId(link.id);
      setTimeout(() => setCopiedId((id) => (id === link.id ? null : id)), 1500);
    } catch {
      // Clipboard may be unavailable (insecure context); ignore.
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDelete(id);
      setLinks((prev) => prev.filter((l) => l.id !== id));
    } catch (error) {
      console.error("Failed to delete magic link:", error);
    } finally {
      setDeletingId(null);
      startTransition(() => {});
    }
  };

  const handleClearAll = async () => {
    setIsClearing(true);
    try {
      await onClearAll();
      setLinks([]);
      setShowClearConfirm(false);
    } catch (error) {
      console.error("Failed to clear magic links:", error);
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Magic Links</CardTitle>
          {links.length > 0 && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setShowClearConfirm(true)}
              disabled={isClearing}
              className="flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              Clear All
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col lg:flex-row gap-4 mb-6">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search ID, name, or email..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">
            {links.length === 0
              ? "No magic links have been sent yet."
              : "No magic links match your search."}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>School ID</TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead>Link</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedLinks.map((link) => (
                <TableRow key={link.id}>
                  <TableCell className="font-mono font-medium">
                    {link.schoolId}
                  </TableCell>
                  <TableCell className="font-medium">
                    {link.studentName}
                  </TableCell>
                  <TableCell>{link.email}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANT[link.status]}>
                      {link.status.charAt(0).toUpperCase() + link.status.slice(1)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {new Date(link.expiresAt).toLocaleString()}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopy(link)}
                      className="flex items-center gap-1.5"
                    >
                      {copiedId === link.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Copy
                        </>
                      )}
                    </Button>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDelete(link.id)}
                      disabled={deletingId === link.id}
                      className="flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {deletingId === link.id ? "Deleting..." : "Delete"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        <Pagination
          page={currentPage}
          pageSize={PAGE_SIZE}
          totalItems={filtered.length}
          onPageChange={setPage}
        />

        {showClearConfirm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-background rounded-lg p-6 max-w-md w-full mx-4 shadow-lg">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-destructive/10 rounded-full flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6 text-destructive" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">Clear All Magic Links?</h3>
                  <p className="text-sm text-muted-foreground">
                    This action cannot be undone
                  </p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                Are you sure you want to delete all {links.length} magic links for
                this campus? Students holding these links will no longer be able
                to use them.
              </p>
              <div className="flex gap-3 justify-end">
                <Button
                  variant="outline"
                  onClick={() => setShowClearConfirm(false)}
                  disabled={isClearing}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleClearAll}
                  disabled={isClearing}
                >
                  {isClearing ? "Clearing..." : "Clear All"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
