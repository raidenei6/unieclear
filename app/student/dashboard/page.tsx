"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getStudentClearanceData } from "@/lib/actions/student-clearance-actions";
import type { StudentClearanceData } from "@/types/eclearance";
import { StudentDashboardView } from "./_components/student-dashboard-view";

export default function StudentDashboardPage() {
  const searchParams = useSearchParams();
  const [data, setData] = useState<StudentClearanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Handle both separate params (schoolYear, semester) and combined param (year)
      let year: string | undefined;
      const schoolYear = searchParams.get("schoolYear");
      const semester = searchParams.get("semester");
      const yearParam = searchParams.get("year");
      
      if (schoolYear && semester) {
        // Format: "2027-2028 - 1"
        year = `${schoolYear} - ${semester}`;
      } else if (yearParam) {
        // Handle combined param (e.g., "2026-2027-1" or "2026-2027 - 1")
        const parts = yearParam.split('-').map(p => p.trim());
        if (parts.length >= 3) {
          year = `${parts[0]}-${parts[1]} - ${parts[2]}`;
        }
      }

      // Load clearance data with optional filtering by year
      const clearanceData = await getStudentClearanceData(year);

      setData(clearanceData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load clearance data");
      console.error("Error fetching clearance data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [searchParams]);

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
            <p className="text-sm text-[#4a4452] font-medium">Loading clearance data...</p>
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
            <p className="text-red-600 font-medium mb-2">Error loading clearance data</p>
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

  if (!data) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="flex items-center justify-center min-h-[400px]">
          <p className="text-sm text-[#4a4452]">No clearance data available</p>
        </div>
      </div>
    );
  }

  return (
    <StudentDashboardView 
      data={data} 
      schoolYear={searchParams.get("schoolYear") || undefined} 
      semester={searchParams.get("semester") || undefined} 
    />
  );
}
