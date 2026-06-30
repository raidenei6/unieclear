"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter, useParams } from "next/navigation";
import { getStudentClearanceData } from "@/lib/actions/student-clearance-actions";
import { getOfficeSubUserAssignment } from "@/lib/actions/office-sub-user-approval-actions";
import { getActiveExecutiveBoardRequirements } from "@/lib/actions/executive-board-requirements-actions";
import type { StudentClearanceData } from "@/types/eclearance";
import { OfficeDetailView } from "./_components/office-detail-view";

export default function OfficeDetailPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const params = useParams();
  const officeId = params.officeId as string;
  const schoolYear = searchParams.get("schoolYear");
  const semester = searchParams.get("semester");
  const [data, setData] = useState<StudentClearanceData | null>(null);
  const [subUserAssignment, setSubUserAssignment] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [executiveBoardRequirements, setExecutiveBoardRequirements] = useState<Array<{
    id: number;
    title: string;
    description: string | null;
    createdAt: string;
  }>>([]);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      let year: string | undefined;
      if (schoolYear && semester) {
        year = `${schoolYear} - ${semester}`;
      }

      const clearanceData = await getStudentClearanceData(year);
      setData(clearanceData);

      // Fetch sub-user assignment if officeId is provided
      let assignment = null;
      if (officeId) {
        try {
          assignment = await getOfficeSubUserAssignment(parseInt(officeId), schoolYear || undefined, semester || undefined);
          setSubUserAssignment(assignment);
        } catch (err) {
          // Sub-user assignment might not exist for this office, that's okay
          console.log("No sub-user assignment for this office");
        }
      }

      // Fetch executive board requirements filtered by organization
      try {
        const organizationId = assignment?.subUserOrganizationId;
        const requirements = await getActiveExecutiveBoardRequirements(organizationId);
        setExecutiveBoardRequirements(requirements);
      } catch (err) {
        console.log("Failed to fetch executive board requirements");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load clearance data");
      console.error("Error fetching clearance data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [searchParams, officeId]);

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="flex flex-col items-center gap-3">
            <div className="relative w-24 h-24">
              <div className="absolute inset-0 rounded-full border-4 border-[#4b1d8f] border-t-transparent animate-spin"></div>
              <img 
                src="/imgs/bisu-logo2.png" 
                alt="BISU Logo" 
                className="w-full h-full object-contain"
              />
            </div>
            <p className="text-sm text-[#4a4452] font-medium">Loading office details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <p className="text-red-600 font-medium mb-2">Error loading office details</p>
            <p className="text-sm text-[#4a4452]">{error}</p>
            <button 
              onClick={fetchData}
              className="mt-4 px-4 py-2 bg-[#4b1d8f] text-white rounded-lg hover:bg-[#330070]"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!data || !officeId) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="flex items-center justify-center min-h-[400px]">
          <p className="text-sm text-[#4a4452]">Office not found</p>
        </div>
      </div>
    );
  }

  return (
    <OfficeDetailView 
      data={data} 
      officeId={parseInt(officeId)}
      schoolYear={schoolYear || undefined}
      semester={semester || undefined}
      subUserAssignment={subUserAssignment}
      executiveBoardRequirements={executiveBoardRequirements}
    />
  );
}
