"use client";

import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import { Button } from "@/components/shared/eclearance/Button";
import { Badge } from "@/components/shared/eclearance/Badge";
import type { StudentClearanceData } from "@/types/eclearance";
import { ChevronLeft, CheckCircle, Clock, XCircle, FileText, User, Calendar, ArrowRight, Check, Flag } from "lucide-react";

interface OfficeDetailViewProps {
  data: StudentClearanceData;
  officeId: number;
  schoolYear?: string;
  semester?: string;
  subUserAssignment?: {
    assignedSubUserId: number | null;
    subUserName: string | null;
    subUserOrganization: string | null;
    subUserApprovedAt: string | null;
    subUserApprovalRemarks: string | null;
    executiveBoardAssignedAt: string | null;
    executiveBoardApprovedAt: string | null;
    executiveBoardApprovalRemarks: string | null;
  } | null;
  executiveBoardRequirements?: Array<{
    id: number;
    title: string;
    description: string | null;
    createdAt: string;
  }>;
}

function renderStatusBadge(status: string, countersignStatus?: "pending" | "countersigned" | "not_cleared") {
  if (countersignStatus && countersignStatus !== "countersigned") {
    return (
      <Badge
        variant="default"
        className="px-3 py-1 bg-orange-100 text-orange-800 border border-orange-300 rounded text-xs font-bold uppercase"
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
      className="px-3 py-1 bg-[#4b1d8f]/10 text-[#271900] border border-[#4b1d8f]/20 rounded text-xs font-bold uppercase"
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
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateString;
  }
}

export function OfficeDetailView({ data, officeId, schoolYear, semester, subUserAssignment, executiveBoardRequirements }: OfficeDetailViewProps) {
  const router = useRouter();
  const { studentInfo, offices, allClearances, officesByClearance } = data;

  // Find the current clearance
  const currentClearance = allClearances?.find(
    c => c.schoolYear === schoolYear && c.semester === semester
  );

  console.log("OfficeDetailView - schoolYear:", schoolYear);
  console.log("OfficeDetailView - semester:", semester);
  console.log("OfficeDetailView - allClearances:", allClearances);
  console.log("OfficeDetailView - currentClearance:", currentClearance);
  console.log("OfficeDetailView - officesByClearance keys:", Object.keys(officesByClearance || {}));

  // Get offices for the current clearance
  const currentOffices = currentClearance && officesByClearance 
    ? officesByClearance[currentClearance.clearanceId] || offices 
    : offices;

  console.log("OfficeDetailView - currentOffices:", currentOffices);
  console.log("OfficeDetailView - officeId:", officeId);

  // Find the specific office - first try current clearance, then search all clearances
  let office = currentOffices.find(o => o.id === officeId);
  
  if (!office && officesByClearance) {
    // Search across all clearances for this office
    for (const [clearanceId, clearanceOffices] of Object.entries(officesByClearance)) {
      const found = clearanceOffices?.find((o: any) => o.id === officeId);
      if (found) {
        office = found;
        console.log(`OfficeDetailView - Found office in clearance ${clearanceId}`);
        break;
      }
    }
  }

  console.log("OfficeDetailView - office:", office);

  const handleBack = () => {
    router.push(`/student/dashboard?schoolYear=${schoolYear}&semester=${semester}`);
  };

  if (!office) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center max-w-md">
            <p className="text-sm text-[#4a4452] mb-2">Office not found</p>
            <p className="text-xs text-[#7b7483] mb-4">
              This office may not be part of the current clearance period ({schoolYear} - Semester {semester}).
            </p>
            <Button
              variant="outline"
              onClick={handleBack}
              className="mt-4"
            >
              Back to Dashboard
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Breadcrumb Navigation */}
      <div className="mb-6 flex items-center gap-2 text-sm">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleBack}
          className="p-0 h-auto text-[#4a4452] hover:text-[#4b1d8f]"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </Button>
        <span className="text-[#7b7483]">/</span>
        <span className="text-[#4a4452]">{office.name}</span>
      </div>

      {/* Office Details Card */}
      <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden mb-6">
        <CardHeader className="bg-gradient-to-r from-[#4b1d8f] to-[#330070] border-b border-[#4b1d8f]/20">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-white text-2xl">{office.name}</CardTitle>
              <p className="text-white/80 text-sm mt-1">
                {currentClearance?.schoolYear} - {currentClearance?.semester} · {currentClearance?.clearanceType.replace('_', ' ').toUpperCase()}
              </p>
            </div>
            {renderStatusBadge(office.status, office.countersignStatus)}
          </div>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Office Information */}
            <div className="space-y-4">
              <h3 className="font-bold text-[#271900] text-lg flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#4b1d8f]" />
                Office Information
              </h3>
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <User className="w-5 h-5 text-[#4a4452] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-[#4a4452] uppercase tracking-wide font-semibold">Head/Director</p>
                    <p className="text-sm text-[#271900]">{office.headName || "-"}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-[#4a4452] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-[#4a4452] uppercase tracking-wide font-semibold">Status</p>
                    <p className="text-sm text-[#271900]">{renderStatusBadge(office.status, office.countersignStatus)}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Calendar className="w-5 h-5 text-[#4a4452] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-[#4a4452] uppercase tracking-wide font-semibold">Date Cleared</p>
                    <p className="text-sm text-[#271900]">{formatDate(office.clearedDate)}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Remarks */}
            <div className="space-y-4">
              <h3 className="font-bold text-[#271900] text-lg flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#4b1d8f]" />
                Remarks
              </h3>
              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                <p className="text-sm text-[#271900]">
                  {office.remarks || "No remarks provided"}
                </p>
              </div>
            </div>
          </div>

          {/* Countersign Information */}
          {office.countersignStatus && office.countersignStatus !== "countersigned" && (
            <div className="mt-6 p-4 bg-orange-50 rounded-lg border border-orange-200">
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-orange-600 mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-orange-800 text-sm">
                    {office.countersignStatus === "pending" ? "Awaiting Countersign" : "Countersign Rejected"}
                  </p>
                  <p className="text-xs text-orange-700 mt-1">
                    This office requires countersign approval before the clearance is complete.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Approval Workflow */}
          {(subUserAssignment?.assignedSubUserId || subUserAssignment?.executiveBoardAssignedAt || (office.countersignStatus && office.countersignStatus !== "countersigned")) && (
            <div className="mt-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
              <h4 className="font-semibold text-gray-800 text-sm mb-4 flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Approval Workflow
              </h4>
              <div className="space-y-3">
                {/* Step 1: Sub-user Assignment */}
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    subUserAssignment?.assignedSubUserId ? 'bg-green-100 text-green-600' : 'bg-gray-200 text-gray-400'
                  }`}>
                    {subUserAssignment?.assignedSubUserId ? <Check className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-800">Sub-User Assignment</p>
                    <p className="text-xs text-gray-600">
                      {subUserAssignment?.subUserName ? `Assigned to ${subUserAssignment.subUserName} (${subUserAssignment.subUserOrganization})` : 'Not assigned'}
                    </p>
                  </div>
                </div>

                {/* Step 2: Sub-user Approval */}
                {subUserAssignment?.assignedSubUserId && (
                  <>
                    <div className="flex items-center gap-3">
                      <ArrowRight className="w-4 h-4 text-gray-300" />
                    </div>
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        subUserAssignment?.subUserApprovedAt ? 'bg-green-100 text-green-600' : 'bg-yellow-100 text-yellow-600'
                      }`}>
                        {subUserAssignment?.subUserApprovedAt ? <Check className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-800">Sub-User Approval</p>
                        <p className="text-xs text-gray-600">
                          {subUserAssignment?.subUserApprovedAt 
                            ? `Approved on ${formatDate(subUserAssignment.subUserApprovedAt)}` 
                            : 'Pending approval'}
                        </p>
                      </div>
                    </div>
                  </>
                )}

                {/* Step 3: Executive Board Assignment - Only for Student Organization */}
                {office.key === "student_organization" && subUserAssignment?.executiveBoardAssignedAt && (
                  <>
                    <div className="flex items-center gap-3">
                      <ArrowRight className="w-4 h-4 text-gray-300" />
                    </div>
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        subUserAssignment?.executiveBoardAssignedAt ? 'bg-green-100 text-green-600' : 'bg-gray-200 text-gray-400'
                      }`}>
                        {subUserAssignment?.executiveBoardAssignedAt ? <Check className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-800">Executive Board Assignment</p>
                        <p className="text-xs text-gray-600">
                          {subUserAssignment?.executiveBoardAssignedAt
                            ? `Assigned on ${formatDate(subUserAssignment.executiveBoardAssignedAt)}`
                            : 'Not assigned'}
                        </p>
                      </div>
                    </div>
                  </>
                )}

                {/* Step 4: Executive Board Approval - Only for Student Organization */}
                {office.key === "student_organization" && subUserAssignment?.executiveBoardAssignedAt && (
                  <>
                    <div className="flex items-center gap-3">
                      <ArrowRight className="w-4 h-4 text-gray-300" />
                    </div>
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        subUserAssignment?.executiveBoardApprovedAt ? 'bg-green-100 text-green-600' : 'bg-yellow-100 text-yellow-600'
                      }`}>
                        {subUserAssignment?.executiveBoardApprovedAt ? <Check className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-800">Executive Board Approval</p>
                        <p className="text-xs text-gray-600">
                          {subUserAssignment?.executiveBoardApprovedAt
                            ? `Approved on ${formatDate(subUserAssignment.executiveBoardApprovedAt)}`
                            : 'Pending approval'}
                        </p>
                      </div>
                    </div>
                  </>
                )}

                {/* Step 5: Countersign Approval - only show if office has countersigners */}
                {office.countersignStatus && (
                  <>
                    <div className="flex items-center gap-3">
                      <ArrowRight className="w-4 h-4 text-gray-300" />
                    </div>
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        office.countersignStatus === 'countersigned' ? 'bg-green-100 text-green-600' : 
                        office.countersignStatus === 'pending' ? 'bg-yellow-100 text-yellow-600' : 'bg-red-100 text-red-600'
                      }`}>
                        {office.countersignStatus === 'countersigned' ? <Check className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-800">Countersign Approval</p>
                        <p className="text-xs text-gray-600">
                          {office.countersignStatus === 'countersigned' ? 'Approved' : 
                           office.countersignStatus === 'pending' ? 'Pending countersign' : 'Countersign rejected'}
                        </p>
                      </div>
                    </div>
                  </>
                )}

                {/* Step 6: Final Clearance */}
                <div className="flex items-center gap-3">
                  <ArrowRight className="w-4 h-4 text-gray-300" />
                </div>
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    office.status === 'Cleared' ? 'bg-green-100 text-green-600' : 
                    office.status === 'Pending' ? 'bg-yellow-100 text-yellow-600' : 'bg-gray-200 text-gray-400'
                  }`}>
                    {office.status === 'Cleared' ? <Check className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-800">Final Clearance</p>
                    <p className="text-xs text-gray-600">
                      {office.status === 'Cleared' ? `Cleared on ${formatDate(office.clearedDate)}` : 
                       office.status === 'Pending' ? 'Pending' : office.status}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Executive Board Requirements - Only for Student Organization when executive is assigned */}
          {executiveBoardRequirements && executiveBoardRequirements.length > 0 && office.key === "student_organization" && subUserAssignment?.executiveBoardAssignedAt && (
            <div className="mt-6 p-4 bg-purple-50 rounded-lg border border-purple-200">
              <h4 className="font-semibold text-purple-800 text-sm mb-3 flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Executive Board Requirements
              </h4>
              <div className="space-y-3">
                {executiveBoardRequirements.map((req) => (
                  <div key={req.id} className="bg-white p-3 rounded-lg border border-purple-100">
                    <p className="font-medium text-purple-900 text-sm">{req.title}</p>
                    {req.description && (
                      <p className="text-xs text-purple-700 mt-1">{req.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Flag Status - Only for Student Organization */}
          {office.key === "student_organization" && office.flaggedAt && (
            <div className="mt-6 p-4 bg-orange-50 rounded-lg border border-orange-200">
              <h4 className="font-semibold text-orange-800 text-sm mb-2 flex items-center gap-2">
                <Flag className="w-4 h-4" />
                Flagged by Executive Board
              </h4>
              {office.flaggedRemarks && (
                <p className="text-sm text-orange-700 mt-1">{office.flaggedRemarks}</p>
              )}
              <p className="text-xs text-orange-600 mt-2">
                Flagged on {formatDate(office.flaggedAt)}
              </p>
            </div>
          )}

          {/* Additional Information */}
          <div className="mt-6 pt-6 border-t border-gray-200">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-3 bg-[#4b1d8f]/5 rounded-lg border border-[#4b1d8f]/10">
                <p className="text-xs text-[#4a4452] uppercase tracking-wide font-semibold">Office ID</p>
                <p className="text-sm font-bold text-[#330070]">{office.id}</p>
              </div>
              <div className="text-center p-3 bg-[#4b1d8f]/5 rounded-lg border border-[#4b1d8f]/10">
                <p className="text-xs text-[#4a4452] uppercase tracking-wide font-semibold">Clearance Type</p>
                <p className="text-sm font-bold text-[#330070]">{currentClearance?.clearanceType.replace('_', ' ').toUpperCase() || "-"}</p>
              </div>
              <div className="text-center p-3 bg-[#4b1d8f]/5 rounded-lg border border-[#4b1d8f]/10">
                <p className="text-xs text-[#4a4452] uppercase tracking-wide font-semibold">School Year</p>
                <p className="text-sm font-bold text-[#330070]">{currentClearance?.schoolYear || "-"}</p>
              </div>
              <div className="text-center p-3 bg-[#4b1d8f]/5 rounded-lg border border-[#4b1d8f]/10">
                <p className="text-xs text-[#4a4452] uppercase tracking-wide font-semibold">Semester</p>
                <p className="text-sm font-bold text-[#330070]">{currentClearance?.semester || "-"}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Student Information Card */}
      <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden">
        <CardHeader className="bg-[#4b1d8f] border-b border-[#4b1d8f]/20">
          <CardTitle className="text-white">Student Information</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-[#4a4452] uppercase tracking-wide font-semibold">Student ID</p>
              <p className="text-sm font-bold text-[#330070]">{studentInfo.studentId}</p>
            </div>
            <div>
              <p className="text-xs text-[#4a4452] uppercase tracking-wide font-semibold">Name</p>
              <p className="text-sm font-bold text-[#330070]">{studentInfo.name}</p>
            </div>
            <div>
              <p className="text-xs text-[#4a4452] uppercase tracking-wide font-semibold">Course</p>
              <p className="text-sm font-bold text-[#330070]">{studentInfo.course}</p>
            </div>
            <div>
              <p className="text-xs text-[#4a4452] uppercase tracking-wide font-semibold">Year</p>
              <p className="text-sm font-bold text-[#330070]">{studentInfo.year}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
