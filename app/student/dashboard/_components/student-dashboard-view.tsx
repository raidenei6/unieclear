"use client";

import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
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
import { BisuLoadingSpinner } from "@/components/shared/eclearance/BisuLoadingSpinner";
import type { StudentClearanceData } from "@/types/eclearance";
import { CheckCircle, Clock, Download, FileQuestion, XCircle, ChevronRight } from "lucide-react";

interface StudentDashboardViewProps {
  data: StudentClearanceData;
  schoolYear?: string;
  semester?: string;
  year?: string;
}

function renderStatusBadge(status: string, countersignStatus?: "pending" | "countersigned" | "not_cleared") {
  // If countersign is required and not yet approved, show that status
  if (countersignStatus && countersignStatus !== "countersigned") {
    return (
      <Badge
        variant="default"
        className="px-2 py-1 bg-orange-100 text-orange-800 border border-orange-300 rounded text-[10px] font-bold uppercase shrink-0"
      >
        {countersignStatus === "pending" ? "Awaiting Countersign" : "Countersign Rejected"}
      </Badge>
    );
  }
  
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

export function StudentDashboardView({ data, schoolYear, semester }: StudentDashboardViewProps) {
  const { studentInfo, clearanceData, offices, allClearances, latestPeriodClearances, officesByClearance, clearanceDataByClearance } = data;
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  // Filter clearances for display based on provided params
  const displayClearances = (() => {
    if (schoolYear && semester && allClearances) {
      // Filter to only clearances matching the provided schoolYear and semester
      return allClearances.filter(
        c => c.schoolYear === schoolYear && c.semester === semester
      );
    }
    // Otherwise use latest period clearances
    return latestPeriodClearances || allClearances;
  })();

  // Auto-select clearance matching schoolYear and semester if provided
  const initialClearance = (() => {
    if (schoolYear && semester && displayClearances) {
      const matched = displayClearances.find(
        c => c.schoolYear === schoolYear && c.semester === semester
      );
      if (matched) return matched;
    }
    return displayClearances && displayClearances.length > 0
      ? displayClearances[0]
      : null;
  })();

  const [selectedClearance, setSelectedClearance] = useState(initialClearance);

  // Use the offices and clearanceData for the currently selected clearance
  // Initialize with data from the selected clearance, not the props
  const initialOffices = selectedClearance && officesByClearance
    ? officesByClearance[selectedClearance.clearanceId] || offices
    : offices;
  const initialClearanceData = selectedClearance && clearanceDataByClearance
    ? clearanceDataByClearance[selectedClearance.clearanceId] || clearanceData
    : clearanceData;

  console.log("StudentDashboardView - selectedClearance:", selectedClearance);
  console.log("StudentDashboardView - officesByClearance:", officesByClearance);
  console.log("StudentDashboardView - initialOffices:", initialOffices);
  console.log("StudentDashboardView - initialClearanceData:", initialClearanceData);
  console.log("StudentDashboardView - initialClearanceData?.totalOffices:", initialClearanceData?.totalOffices);

  const [currentOffices, setCurrentOffices] = useState(initialOffices);
  const [currentClearanceData, setCurrentClearanceData] = useState(initialClearanceData);

  // Sync state when selectedClearance changes
  useEffect(() => {
    if (selectedClearance && officesByClearance && clearanceDataByClearance) {
      setCurrentOffices(officesByClearance[selectedClearance.clearanceId] || []);
      setCurrentClearanceData(clearanceDataByClearance[selectedClearance.clearanceId] || {
        schoolYear: selectedClearance.schoolYear,
        semester: selectedClearance.semester,
        clearanceType: selectedClearance.clearanceType,
        totalOffices: 0,
        cleared: 0,
        pending: 0,
        notCleared: 0,
      });
    }
  }, [selectedClearance, officesByClearance, clearanceDataByClearance]);

  // No active clearance for the current semester means the student isn't
  // enrolled in any clearance yet.
  const hasEnrollment = currentClearanceData.totalOffices > 0;
  const progress = hasEnrollment
    ? Math.round((currentClearanceData.cleared / currentClearanceData.totalOffices) * 100)
    : 0;

  const handleClearanceSelect = (clearance: { clearanceId: number; schoolYear: string; semester: string; clearanceType: string }) => {
    setSelectedClearance(clearance);
    setPage(1); // Reset pagination when switching clearances
    // Switch to the offices and clearance data for the selected clearance
    if (officesByClearance && clearanceDataByClearance) {
      setCurrentOffices(officesByClearance[clearance.clearanceId] || []);
      setCurrentClearanceData(clearanceDataByClearance[clearance.clearanceId] || {
        schoolYear: "",
        semester: "",
        totalOffices: 0,
        cleared: 0,
        pending: 0,
        notCleared: 0,
      });
    }
  };

  const [page, setPage] = useState(1);
  const PAGE_SIZE = 5;
  const totalPages = Math.max(1, Math.ceil(currentOffices.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedOffices = currentOffices.slice(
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
      {displayClearances && displayClearances.length > 0 && (
        <div className="mb-6">
          <h3 className="font-bold text-[#271900] text-lg mb-4">
            {displayClearances.length === 1
              ? `Your Clearance - ${selectedClearance?.clearanceType.replace('_', ' ').toUpperCase() || displayClearances[0].clearanceType.replace('_', ' ').toUpperCase()}`
              : 'Your Clearances'}
          </h3>
          <div className="flex gap-4 flex-wrap">
            {displayClearances.map((c: any) => (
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
                {c.unit && <div className="text-xs opacity-60 mt-1">{c.unit}</div>}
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
              No clearance offices assigned
            </p>
            <p className="text-sm text-[#4a4452] max-w-md">
              {displayClearances && displayClearances.length > 0
                ? "A clearance period is open, but no offices have been assigned yet. Please wait for your registrar to configure the clearance offices."
                : "No active clearance period is currently open. Once your registrar opens clearance for this period, your office-by-office status will appear here."
              }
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
                <p className="text-base sm:text-lg font-bold text-[#330070] truncate">{currentClearanceData.schoolYear} - {currentClearanceData.semester}</p>
                {currentClearanceData.clearanceType && (
                  <p className="text-xs text-[#4a4452] mt-1">
                    Type: <span className="font-semibold text-[#4b1d8f]">{currentClearanceData.clearanceType.replace('_', ' ').toUpperCase()}</span>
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
                <p className="text-xl sm:text-2xl font-bold text-[#330070]">{currentClearanceData.cleared}</p>
                <p className="text-[10px] sm:text-xs text-[#4a4452] uppercase tracking-wide text-center">Cleared</p>
              </div>
              <div className="flex flex-col items-center p-3 sm:p-4 bg-[#F4B942]/5 rounded-lg border border-[#F4B942]/10">
                <Clock className="w-5 h-5 sm:w-6 sm:h-6 text-[#F4B942] mb-2" />
                <p className="text-xl sm:text-2xl font-bold text-[#330070]">{currentClearanceData.notCleared}</p>
                <p className="text-[10px] sm:text-xs text-[#4a4452] uppercase tracking-wide text-center">Not Cleared</p>
              </div>
              <div className="flex flex-col items-center p-3 sm:p-4 bg-[#ba1a1a]/5 rounded-lg border border-[#ba1a1a]/10">
                <XCircle className="w-5 h-5 sm:w-6 sm:h-6 text-[#ba1a1a] mb-2" />
                <p className="text-xl sm:text-2xl font-bold text-[#330070]">{currentClearanceData.pending}</p>
                <p className="text-[10px] sm:text-xs text-[#4a4452] uppercase tracking-wide text-center">On-Hold</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden relative">
          {/* Loading overlay for office-by-office status */}
          {isPending && (
            <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-10">
              <BisuLoadingSpinner text="Loading status..." />
            </div>
          )}
          <CardHeader className="bg-[#4b1d8f] border-b border-[#4b1d8f]/20">
            <CardTitle className="text-white">Office-by-Office Status</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {/* Desktop / tablet: table */}
            <div className="hidden md:block">
              <Table className="w-full text-left border-collapse">
                <TableHeader>
                  <TableRow>
                    <TableHead>Office</TableHead>
                    <TableHead>Head/Director</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Remarks</TableHead>
                    <TableHead>Date Cleared</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedOffices.map((office) => (
                    <TableRow
                      key={office.id}
                      className="cursor-pointer hover:bg-gray-50"
                      onClick={() => router.push(`/student/dashboard/office/${office.id}?schoolYear=${currentClearanceData.schoolYear}&semester=${currentClearanceData.semester}`)}
                    >
                      <TableCell className="font-medium">{office.name}</TableCell>
                      <TableCell>{office.headName || "-"}</TableCell>
                      <TableCell>{renderStatusBadge(office.status, office.countersignStatus)}</TableCell>
                      <TableCell>
                        {office.remarks || "-"}
                      </TableCell>
                      <TableCell>
                        {formatDate(office.clearedDate)}
                      </TableCell>
                      <TableCell>
                        <ChevronRight className="w-4 h-4 text-gray-400" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile: stacked cards */}
            <ul className="md:hidden divide-y divide-gray-200">
              {paginatedOffices.map((office) => (
                <li
                  key={office.id}
                  className="p-4 cursor-pointer hover:bg-gray-50"
                  onClick={() => router.push(`/student/dashboard/office/${office.id}?schoolYear=${currentClearanceData.schoolYear}&semester=${currentClearanceData.semester}`)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-semibold text-[#271900] text-sm">{office.name}</p>
                    <div className="flex items-center gap-2">
                      {renderStatusBadge(office.status, office.countersignStatus)}
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </div>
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
                totalItems={currentOffices.length}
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
