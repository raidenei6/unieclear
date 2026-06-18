"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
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
import { Select } from "@/components/shared/eclearance/Select";
import { Badge } from "@/components/shared/eclearance/Badge";
import { Pagination } from "@/components/shared/eclearance/Pagination";
import {
  CAMPUSES,
  USER_STATUSES,
} from "@/lib/constants";
import { getAccountLoginId } from "@/lib/user-account";
import type { AdminUser } from "@/types/eclearance";

interface AdminOfficesPanelProps {
  initialStaff: AdminUser[];
  hideCampus?: boolean;
  officeOptions?: Array<{ value: string; label: string }>;
}

export function AdminOfficesPanel({
  initialStaff,
  hideCampus = false,
  officeOptions = [],
}: AdminOfficesPanelProps) {
  const router = useRouter();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [staff, setStaff] = useState(initialStaff);

  const officeLabelMap = new Map(officeOptions.map((o) => [o.value, o.label]));
  const [page, setPage] = useState(1);

  const PAGE_SIZE = 5;
  const totalPages = Math.max(1, Math.ceil(staff.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedStaff = staff.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  useEffect(() => {
    setStaff(initialStaff);
    setPage(1);
  }, [initialStaff]);

  const pushParams = (updates: Record<string, string | undefined>) => {
    const urlParams = new URLSearchParams(params.toString());
    Object.entries(updates).forEach(([k, v]) => {
      if (v && v !== "all") urlParams.set(k, v);
      else urlParams.delete(k);
    });
    startTransition(() => {
      router.replace(`/admin/offices?${urlParams.toString()}`, {
        scroll: false,
      });
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Office Staff</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col lg:flex-row gap-4 mb-6">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
                placeholder="Search name or ISMIS ID..."
              defaultValue={params.get("q") ?? ""}
              onChange={(e) => pushParams({ q: e.target.value || undefined })}
              className="pl-10"
            />
          </div>
          <Select
            className="w-full lg:w-48"
            defaultValue={params.get("office") ?? "all"}
            onChange={(e) => pushParams({ office: e.target.value })}
          >
            <option value="all">All Offices</option>
            {officeOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
          {!hideCampus && (
            <Select
              className="w-full lg:w-44"
              defaultValue={params.get("campus") ?? "all"}
              onChange={(e) => pushParams({ campus: e.target.value })}
            >
              <option value="all">All Campuses</option>
              {CAMPUSES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
          )}
          <Select
            className="w-full lg:w-36"
            defaultValue={params.get("status") ?? "all"}
            onChange={(e) => pushParams({ status: e.target.value })}
          >
            <option value="all">All Status</option>
            {USER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </div>

        <div className={isPending ? "opacity-60 pointer-events-none" : ""}>
          {staff.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No office staff match your filters.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>ISMIS ID</TableHead>
                  <TableHead>Office</TableHead>
                  {!hideCampus && <TableHead>Campus</TableHead>}
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedStaff.map((member) => (
                  <TableRow key={getAccountLoginId(member)}>
                    <TableCell className="font-medium">{member.name}</TableCell>
                    <TableCell className="font-mono">
                      {member.ismisId ?? "—"}
                    </TableCell>
                    <TableCell>
                      {member.office ? (officeLabelMap.get(member.office) || member.office) : "—"}
                    </TableCell>
                    {!hideCampus && <TableCell>{member.campus}</TableCell>}
                    <TableCell>
                      <Badge
                        variant={
                          member.status === "Active" ? "active" : "inactive"
                        }
                      >
                        {member.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          <Pagination
            page={currentPage}
            pageSize={PAGE_SIZE}
            totalItems={staff.length}
            onPageChange={setPage}
          />
        </div>
      </CardContent>
    </Card>
  );
}
