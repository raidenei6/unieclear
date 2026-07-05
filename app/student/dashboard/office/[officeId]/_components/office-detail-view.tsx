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
    subUserAssignedAt: string | null;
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
  officeRequirements?: Array<{
    id: number;
    title: string;
    description: string | null;
    createdAt: string;
    createdByPosition: string | null;
    createdByOrganization: string | null;
    createdByName: string | null;
  }>;
  signatoryRequirements?: Array<{
    id: number;
    title: string;
    description: string | null;
    createdAt: string;
    createdByPosition: string | null;
    createdByOrganization: string | null;
    createdByName: string | null;
  }>;
}

function renderStatusBadge(status: string, countersignStatus?: "pending" | "countersigned" | "not_cleared", variant: "header" | "inline" = "header") {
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

  const baseClassName = "px-3 py-1 rounded text-xs font-bold uppercase";
  const statusText = status === "Hold" ? "On-Hold" : status === "Pending" ? "Not Cleared" : status;

  if (variant === "header") {
    // For header section with purple background - use white text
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
        className={`${baseClassName} bg-white/20 text-white border border-white/30`}
      >
        {statusText}
      </Badge>
    );
  } else {
    // For inline section with white background - use dark text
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
        className={`${baseClassName} bg-[#4b1d8f]/10 text-[#271900] border border-[#4b1d8f]/20`}
      >
        {statusText}
      </Badge>
    );
  }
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

export function OfficeDetailView({ data, officeId, schoolYear, semester, subUserAssignment, executiveBoardRequirements, officeRequirements, signatoryRequirements }: OfficeDetailViewProps) {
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
      <Card className="rounded-xl shadow-lg border border-[#7b7483] overflow-hidden mb-6">
        <div className="bg-gradient-to-r from-[#4b1d8f] to-[#330070] p-6 rounded-t-xl">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-white text-2xl">{office.name}</CardTitle>
              <p className="text-white/80 text-sm mt-1">
                {currentClearance?.schoolYear} - {currentClearance?.semester} · {(office.clearanceType || currentClearance?.clearanceType)?.replace('_', ' ').toUpperCase()}
              </p>
            </div>
            {renderStatusBadge(office.status, office.countersignStatus)}
          </div>
        </div>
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
                    <p className="text-sm text-[#271900]">{renderStatusBadge(office.status, office.countersignStatus, "inline")}</p>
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

              {/* Office Requirements - Display under Remarks when not cleared */}
              {officeRequirements && officeRequirements.length > 0 && office.status !== "Cleared" && (
                <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <h4 className="font-semibold text-blue-800 text-sm mb-3 flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    Office Requirements
                  </h4>
                  <div className="space-y-3">
                    {officeRequirements.map((req) => (
                      <div key={req.id} className="bg-white p-3 rounded-lg border border-blue-100">
                        <p className="font-medium text-blue-900 text-sm">{req.title}</p>
                        {req.description && (
                          <p className="text-xs text-blue-700 mt-1">{req.description}</p>
                        )}
                        {(req.createdByName || req.createdByPosition || req.createdByOrganization) && (
                          <div className="mt-2 pt-2 border-t border-blue-100">
                            <p className="text-xs text-blue-600">
                              {req.createdByName && <span>By: {req.createdByName}</span>}
                              {(req.createdByName && req.createdByPosition) && <span> · </span>}
                              {req.createdByPosition && <span>{req.createdByPosition}</span>}
                              {(req.createdByPosition && req.createdByOrganization) && <span> · </span>}
                              {req.createdByOrganization && <span>{req.createdByOrganization}</span>}
                            </p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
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

          {/* Approval Workflow - Only show when signatory is assigned */}
          {subUserAssignment?.assignedSubUserId && (
            <div className="mt-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
              <h4 className="font-semibold text-gray-800 text-sm mb-4 flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Approval Workflow
              </h4>
              <div className="space-y-0">
                {/* Step 1: Sub-user Assignment */}
                <div className="flex items-center gap-3 animate-fade-in" style={{ animationDelay: '0ms' }}>
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 ${
                    subUserAssignment?.assignedSubUserId ? 'bg-green-500 text-white shadow-lg shadow-green-200' : 'bg-gray-200 text-gray-400'
                  }`}>
                    {subUserAssignment?.assignedSubUserId ? <Check className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-800">Signatory Assignment</p>
                    <p className="text-xs text-gray-600">
                      {subUserAssignment?.subUserAssignedAt || subUserAssignment?.assignedSubUserId || subUserAssignment?.subUserName ? 'Assigned' : 'Not assigned'}
                    </p>
                  </div>
                </div>

                {/* Connector Line */}
                <div className="ml-5 w-0.5 h-6 bg-gray-200 transition-all duration-300"></div>

                {/* Step 2: Signatory Approval */}
                <div className="flex items-center gap-3 animate-fade-in" style={{ animationDelay: '100ms' }}>
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 ${
                    subUserAssignment?.subUserApprovedAt ? 'bg-green-500 text-white shadow-lg shadow-green-200' : 'bg-yellow-400 text-white shadow-lg shadow-yellow-200'
                  }`}>
                    {subUserAssignment?.subUserApprovedAt ? <Check className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-800">Signatory Approval</p>
                    <p className="text-xs text-gray-600">
                      {subUserAssignment?.subUserApprovedAt
                        ? `Approved on ${formatDate(subUserAssignment.subUserApprovedAt)}`
                        : 'Pending approval'}
                    </p>
                  </div>
                </div>

                {/* Connector Line - Only if executive board is assigned */}
                {office.executiveBoardAssignedAt && (
                  <div className="ml-5 w-0.5 h-6 bg-gray-200 transition-all duration-300"></div>
                )}

                {/* Step 3: Executive Board Assignment */}
                {office.executiveBoardAssignedAt && (
                  <div className="flex items-center gap-3 animate-fade-in" style={{ animationDelay: '200ms' }}>
                    <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-green-500 text-white shadow-lg shadow-green-200 transition-all duration-300">
                      <Check className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-800">Executive Board Assignment</p>
                      <p className="text-xs text-gray-600">
                        Assigned
                      </p>
                    </div>
                  </div>
                )}

                {/* Connector Line - Only if executive board is assigned */}
                {office.executiveBoardAssignedAt && (
                  <div className="ml-5 w-0.5 h-6 bg-gray-200 transition-all duration-300"></div>
                )}

                {/* Step 4: Executive Board Approval */}
                {office.executiveBoardAssignedAt && (
                  <div className="flex items-center gap-3 animate-fade-in" style={{ animationDelay: '300ms' }}>
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 ${
                      office.executiveBoardApprovedAt ? 'bg-green-500 text-white shadow-lg shadow-green-200' : 'bg-yellow-400 text-white shadow-lg shadow-yellow-200'
                    }`}>
                      {office.executiveBoardApprovedAt ? <Check className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-800">Executive Board Approval</p>
                      <p className="text-xs text-gray-600">
                        {office.executiveBoardApprovedAt
                          ? `Approved on ${formatDate(office.executiveBoardApprovedAt)}`
                          : 'Pending approval'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Connector Line */}
                <div className="ml-5 w-0.5 h-6 bg-gray-200 transition-all duration-300"></div>

                {/* Step 5: Final Clearance */}
                <div className="flex items-center gap-3 animate-fade-in" style={{ animationDelay: '400ms' }}>
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 ${
                    office.status === 'Cleared' || office.clearedDate ? 'bg-green-500 text-white shadow-lg shadow-green-200' :
                    office.status === 'Pending' ? 'bg-yellow-400 text-white shadow-lg shadow-yellow-200' : 'bg-gray-200 text-gray-400'
                  }`}>
                    {office.status === 'Cleared' || office.clearedDate ? <Check className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-800">Final Clearance</p>
                    <p className="text-xs text-gray-600">
                      {office.status === 'Cleared' || office.clearedDate ? `Cleared on ${formatDate(office.clearedDate)}` :
                       office.status === 'Pending' ? 'Pending' : office.status}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Executive Board Requirements - For all offices when executive is assigned but not yet approved */}
          {executiveBoardRequirements && executiveBoardRequirements.length > 0 && subUserAssignment?.executiveBoardAssignedAt && !subUserAssignment?.executiveBoardApprovedAt && (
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

          {/* Signatory Requirements - Display under Approval Workflow when signatory has created requirements and not approved */}
          {signatoryRequirements && signatoryRequirements.length > 0 && !subUserAssignment?.subUserApprovedAt && (
            <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <h4 className="font-semibold text-blue-800 text-sm mb-3 flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Signatory Requirements
              </h4>
              <div className="space-y-3">
                {signatoryRequirements.map((req) => (
                  <div key={req.id} className="bg-white p-3 rounded-lg border border-blue-100">
                    <p className="font-medium text-blue-900 text-sm">{req.title}</p>
                    {req.description && (
                      <p className="text-xs text-blue-700 mt-1">{req.description}</p>
                    )}
                    {(req.createdByName || req.createdByPosition || req.createdByOrganization) && (
                      <div className="mt-2 pt-2 border-t border-blue-100">
                        <p className="text-xs text-blue-600">
                          {req.createdByName && <span>By: {req.createdByName}</span>}
                          {(req.createdByName && req.createdByPosition) && <span> · </span>}
                          {req.createdByPosition && <span>{req.createdByPosition}</span>}
                          {(req.createdByPosition && req.createdByOrganization) && <span> · </span>}
                          {req.createdByOrganization && <span>{req.createdByOrganization}</span>}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Flag Status Table - Always show if there are flags */}
          {(office.flaggedAt || office.executiveFlaggedAt) && (
            <div className="mt-6">
              <h4 className="font-semibold text-[#4a4452] text-sm mb-3 flex items-center gap-2">
                <Flag className="w-4 h-4" />
                Flag Information
              </h4>
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[600px]">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="text-left px-4 py-2 font-medium text-gray-700 whitespace-nowrap">Flag Type</th>
                        <th className="text-left px-4 py-2 font-medium text-gray-700 whitespace-nowrap">Position</th>
                        <th className="text-left px-4 py-2 font-medium text-gray-700 whitespace-nowrap">Flagged By</th>
                        <th className="text-left px-4 py-2 font-medium text-gray-700 whitespace-nowrap">Remarks</th>
                        <th className="text-left px-4 py-2 font-medium text-gray-700 whitespace-nowrap">Date Flagged</th>
                      </tr>
                    </thead>
                    <tbody>
                      {office.flaggedAt && (
                        <tr className="border-t border-gray-200">
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1 text-red-600 font-medium">
                              <Flag className="w-3 h-3" />
                              Signatory Flag
                            </span>
                          </td>
                          <td className="px-4 py-3 text-gray-700">
                            {office.flaggerPosition || "-"}
                          </td>
                          <td className="px-4 py-3 text-gray-700">
                            {office.flaggerName || "-"}
                          </td>
                          <td className="px-4 py-3 text-gray-700">
                            {office.flaggedRemarks || "-"}
                          </td>
                          <td className="px-4 py-3 text-gray-600">
                            {formatDate(office.flaggedAt)}
                          </td>
                        </tr>
                      )}
                      {office.executiveFlaggedAt && (
                        <tr className="border-t border-gray-200">
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1 text-orange-600 font-medium">
                              <Flag className="w-3 h-3" />
                              Executive Board Flag
                            </span>
                          </td>
                          <td className="px-4 py-3 text-gray-700">
                            {office.executiveFlaggerPosition || "-"}
                          </td>
                          <td className="px-4 py-3 text-gray-700">
                            {office.executiveFlaggerName || "-"}
                          </td>
                          <td className="px-4 py-3 text-gray-700">
                            {office.executiveFlaggedRemarks || "-"}
                          </td>
                          <td className="px-4 py-3 text-gray-600">
                            {formatDate(office.executiveFlaggedAt)}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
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
                <p className="text-sm font-bold text-[#330070]">{(office.clearanceType || currentClearance?.clearanceType)?.replace('_', ' ').toUpperCase() || "-"}</p>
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
        <CardHeader className="bg-gradient-to-r from-[#4b1d8f] to-[#330070] border-b border-[#4b1d8f]/20">
          <CardTitle className="text-white text-lg">Student Information</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <User className="w-5 h-5 text-[#4a4452] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-[#4a4452] uppercase tracking-wide font-semibold">Student ID</p>
                  <p className="text-sm text-[#271900]">{studentInfo.studentId}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <User className="w-5 h-5 text-[#4a4452] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-[#4a4452] uppercase tracking-wide font-semibold">Name</p>
                  <p className="text-sm text-[#271900]">{studentInfo.name}</p>
                </div>
              </div>
            </div>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <FileText className="w-5 h-5 text-[#4a4452] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-[#4a4452] uppercase tracking-wide font-semibold">Course</p>
                  <p className="text-sm text-[#271900]">{studentInfo.course}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Calendar className="w-5 h-5 text-[#4a4452] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-[#4a4452] uppercase tracking-wide font-semibold">Year</p>
                  <p className="text-sm text-[#271900]">{studentInfo.year}</p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
