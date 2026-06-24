"use client";

import { useState, useEffect, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/eclearance/Table";
import { Button } from "@/components/shared/eclearance/Button";
import { Badge } from "@/components/shared/eclearance/Badge";
import { Pagination } from "@/components/shared/eclearance/Pagination";
import type { StudentClearanceData } from "@/types/eclearance";
import { CheckCircle, Clock, Download, FileQuestion, XCircle } from "lucide-react";

interface StudentDashboardViewProps {
  data: StudentClearanceData;
}

function renderStatusBadge(status: string) {
  return (
    <Badge
      variant={
        status === "Cleared"
          ? "cleared"
          : status === "Not Cleared"
            ? "not-cleared"
            : status === "Hold"
              ? "on-hold"
              : "not-cleared"
      }
      className="px-2 py-1 bg-[#4b1d8f]/10 text-[#271900] border border-[#4b1d8f]/20 rounded text-[10px] font-bold uppercase shrink-0"
    >
      {status === "Hold" ? "On-Hold" : status === "Pending" ? "Not Cleared" : status}
    </Badge>
  );
}

function formatDate(dateString: string | null | undefined): string {
  if (!dateString) return "-";
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateString;
  }
}

export function StudentDashboardView({ data }: StudentDashboardViewProps) {
  const { studentInfo, clearanceData, offices, allClearances } = data;
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const currentClearanceId = searchParams.get("clearanceId");
  const selectedYear = searchParams.get("year");

  // No active clearance for the current semester means the student isn't
  // enrolled in any clearance yet.
  const hasEnrollment = clearanceData.totalOffices > 0;
  const progress = hasEnrollment
    ? Math.round((clearanceData.cleared / clearanceData.totalOffices) * 100)
    : 0;

  // Filter clearances to show only those for the selected academic year
  // Convert URL format (e.g., "2026-2027-1") to display format (e.g., "2026-2027 - 1")
  let normalizedYear: string | undefined;
  if (selectedYear) {
    const parts = selectedYear.split('-');
    if (parts.length >= 3) {
      // Format: "2026-2027-1" -> "2026-2027 - 1"
      normalizedYear = `${parts[0]}-${parts[1]} - ${parts[2]}`;
    } else {
      // Already in display format
      normalizedYear = selectedYear;
    }
  }
  const filteredClearances = normalizedYear && allClearances
    ? allClearances.filter(c => `${c.schoolYear} - ${c.semester}` === normalizedYear)
    : allClearances;

  const [selectedClearance, setSelectedClearance] = useState(
    filteredClearances && filteredClearances.length > 0
      ? filteredClearances[0]
      : null
  );

  // Automatically select the first clearance when year/semester changes
  useEffect(() => {
    if (filteredClearances && filteredClearances.length > 0) {
      setSelectedClearance(filteredClearances[0]);
      // Update URL with the selected clearance
      const encodedYear = selectedYear ? selectedYear.replace(' - ', '-') : '';
      startTransition(() => {
        router.push(`/student/dashboard?clearanceId=${filteredClearances[0].clearanceId}&year=${encodedYear}`, { scroll: false });
      });
    }
  }, [normalizedYear]);

  const handleClearanceSelect = (clearance: { clearanceId: number; schoolYear: string; semester: string; clearanceType: string }) => {
    setSelectedClearance(clearance);
    const encodedYear = selectedYear ? selectedYear.replace(' - ', '-') : '';
    startTransition(() => {
      router.push(`/student/dashboard?clearanceId=${clearance.clearanceId}&year=${encodedYear}`);
    });
  };

  const [page, setPage] = useState(1);
  const PAGE_SIZE = 5;
  const totalPages = Math.max(1, Math.ceil(offices.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedOffices = offices.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Page-level subheading + actions (global header handles title/profile) */}
      <div className="mb-6 lg:mb-8 flex items-center justify-between gap-3">
        <p className="text-sm text-[#4a4452] min-w-0 truncate">
          {studentInfo.studentId} - {studentInfo.course} {studentInfo.year}
        </p>
        <Button className="bg-[#330070] text-white hover:bg-[#4b1d8f] shrink-0" disabled={!hasEnrollment || progress < 100}>
          <Download className="w-4 h-4" />
        </Button>
      </div>

      {/* Clearance Type Selector */}
      {filteredClearances && filteredClearances.length > 0 && (
        <div className="mb-6">
          <h3 className="font-bold text-[#271900] text-lg mb-4">Your Clearances</h3>
          <div className="flex gap-4 flex-wrap">
            {filteredClearances.map((c) => (
              <button
                key={c.clearanceId}
                onClick={() => handleClearanceSelect(c)}
                className={`px-6 py-4 rounded-xl border-2 transition-all ${
                  selectedClearance?.clearanceId === c.clearanceId
                    ? "bg-[#4b1d8f] text-white border-[#4b1d8f]"
                    : "bg-white text-[#271900] border-[#7b7483] hover:border-[#4b1d8f]"
                }`}
              >
                <div className="font-bold">{c.clearanceType.replace('_', ' ').toUpperCase()}</div>
                <div className="text-sm opacity-80">{c.schoolYear} - {c.semester}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {!hasEnrollment ? (
        <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden">
          <CardContent className="py-16 flex flex-col items-center text-center gap-3">
            <FileQuestion className="w-12 h-12 text-[#7b7483]" />
            <p className="text-lg font-bold text-[#271900]">
              No enrollment data for this semester
            </p>
            <p className="text-sm text-[#4a4452] max-w-md">
              You&apos;re not enrolled in an active clearance right now. Once your
              registrar opens clearance for this period, your office-by-office
              status will appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
      <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden mb-6 bg-white">
          <CardHeader className="bg-gradient-to-r from-[#4b1d8f] to-[#330070] border-b border-[#4b1d8f]/20">
            <CardTitle className="text-white">Clearance Progress</CardTitle>
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-6">
              <div className="min-w-0">
                <p className="text-xs text-[#4a4452] uppercase tracking-wider font-semibold">Academic Year</p>
                <p className="text-base sm:text-lg font-bold text-[#330070] truncate">{clearanceData.schoolYear} - {clearanceData.semester}</p>
                {clearanceData.clearanceType && (
                  <p className="text-xs text-[#4a4452] mt-1">
                    Type: <span className="font-semibold text-[#4b1d8f]">{clearanceData.clearanceType.replace('_', ' ').toUpperCase()}</span>
                  </p>
                )}
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs text-[#4a4452] uppercase tracking-wider font-semibold">Completion</p>
                <p className="text-2xl sm:text-3xl font-bold text-[#4b1d8f]">{progress}%</p>
              </div>
            </div>
            <div className="h-4 bg-gray-100 rounded-full overflow-hidden mb-6 shadow-inner">
              <div
                className="h-full bg-gradient-to-r from-[#4b1d8f] to-[#6b3dd8] transition-all duration-500 ease-out shadow-lg"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-6">
              <div className="flex flex-col items-center p-3 sm:p-4 bg-[#4b1d8f]/5 rounded-lg border border-[#4b1d8f]/10">
                <CheckCircle className="w-5 h-5 sm:w-6 sm:h-6 text-[#4b1d8f] mb-2" />
                <p className="text-xl sm:text-2xl font-bold text-[#330070]">{clearanceData.cleared}</p>
                <p className="text-[10px] sm:text-xs text-[#4a4452] uppercase tracking-wide text-center">Cleared</p>
              </div>
              <div className="flex flex-col items-center p-3 sm:p-4 bg-[#F4B942]/5 rounded-lg border border-[#F4B942]/10">
                <Clock className="w-5 h-5 sm:w-6 sm:h-6 text-[#F4B942] mb-2" />
                <p className="text-xl sm:text-2xl font-bold text-[#330070]">{clearanceData.notCleared}</p>
                <p className="text-[10px] sm:text-xs text-[#4a4452] uppercase tracking-wide text-center">Not Cleared</p>
              </div>
              <div className="flex flex-col items-center p-3 sm:p-4 bg-[#ba1a1a]/5 rounded-lg border border-[#ba1a1a]/10">
                <XCircle className="w-5 h-5 sm:w-6 sm:h-6 text-[#ba1a1a] mb-2" />
                <p className="text-xl sm:text-2xl font-bold text-[#330070]">{clearanceData.pending}</p>
                <p className="text-[10px] sm:text-xs text-[#4a4452] uppercase tracking-wide text-center">On-Hold</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden relative">
          {/* Loading overlay for office-by-office status */}
          {isPending && (
            <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-10">
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 border-4 border-[#4b1d8f] border-t-transparent rounded-full animate-spin"></div>
                <p className="text-sm text-[#4a4452] font-medium">Loading status...</p>
              </div>
            </div>
          )}
          <CardHeader className="bg-[#ffebce] border-b border-[#ffdea7]">
            <CardTitle className="text-[#271900]">Office-by-Office Status</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {/* Desktop / tablet: table */}
            <div className="hidden md:block">
              <Table className="w-full text-left border-collapse">
                <TableHeader>
                  <TableRow className="bg-[#ffebce] text-[#4a4452] uppercase text-[11px] font-bold tracking-wider">
                    <TableHead className="px-6 py-4 border-b border-[#ffdea7]">Office</TableHead>
                    <TableHead className="px-6 py-4 border-b border-[#ffdea7]">Head/Director</TableHead>
                    <TableHead className="px-6 py-4 border-b border-[#ffdea7]">Status</TableHead>
                    <TableHead className="px-6 py-4 border-b border-[#ffdea7]">Remarks</TableHead>
                    <TableHead className="px-6 py-4 border-b border-[#ffdea7]">Date Cleared</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-[#ffdea7] text-sm">
                  {paginatedOffices.map((office) => (
                    <TableRow key={office.id} className="hover:bg-[#fff2e1] transition-colors">
                      <TableCell className="px-6 py-4 font-medium text-[#271900]">{office.name}</TableCell>
                      <TableCell className="px-6 py-4 text-[#4a4452]">{office.headName || "-"}</TableCell>
                      <TableCell className="px-6 py-4">{renderStatusBadge(office.status)}</TableCell>
                      <TableCell className="px-6 py-4 text-[#4a4452]">
                        {office.remarks || "-"}
                      </TableCell>
                      <TableCell className="px-6 py-4 text-[#4a4452]">
                        {formatDate(office.clearedDate)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile: stacked cards */}
            <ul className="md:hidden divide-y divide-[#ffdea7]">
              {paginatedOffices.map((office) => (
                <li key={office.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-semibold text-[#271900] text-sm">{office.name}</p>
                    {renderStatusBadge(office.status)}
                  </div>
                  <dl className="mt-2 space-y-1 text-xs">
                    <div className="flex gap-2">
                      <dt className="text-[#4a4452] uppercase tracking-wide font-semibold shrink-0">Head/Director:</dt>
                      <dd className="text-[#271900]">{office.headName || "-"}</dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="text-[#4a4452] uppercase tracking-wide font-semibold shrink-0">Remarks:</dt>
                      <dd className="text-[#271900]">{office.remarks || "-"}</dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="text-[#4a4452] uppercase tracking-wide font-semibold shrink-0">Date Cleared:</dt>
                      <dd className="text-[#271900]">{formatDate(office.clearedDate)}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>

            <div className="px-4 sm:px-6 pb-4">
              <Pagination
                page={currentPage}
                pageSize={PAGE_SIZE}
                totalItems={offices.length}
                onPageChange={setPage}
              />
            </div>
          </CardContent>
        </Card>
        </>
      )}
    </div>
  );
}
