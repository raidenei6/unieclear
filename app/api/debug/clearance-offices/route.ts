import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { CAMPUS_ID_BY_NAME } from "@/lib/constants";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    
    // Only allow registrar/admin to access this debug endpoint
    if (!session || (session.role !== "registrar" && session.role !== "admin")) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 403 }
      );
    }

    const officeKey = request.nextUrl.searchParams.get("officeKey");
    const campusName = session.campus;

    if (!officeKey || !campusName) {
      return NextResponse.json(
        { error: "Missing officeKey or campus" },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Supabase not configured" },
        { status: 500 }
      );
    }

    const campusId = CAMPUS_ID_BY_NAME[campusName];
    if (!campusId) {
      return NextResponse.json(
        { error: `Campus "${campusName}" not found` },
        { status: 400 }
      );
    }

    // Get all clearance_offices for this office
    const { data: clearanceOffices, error: coError } = await supabase
      .from("clearance_offices")
      .select("clearance_id, office_key, office_name, clearance:clearance_id(clearance_id, school_year, semester, clearance_type, status, campus_id)")
      .eq("office_key", officeKey);

    if (coError) {
      return NextResponse.json(
        { error: `Failed to fetch clearance offices: ${coError.message}` },
        { status: 500 }
      );
    }

    // Get clearances for this campus
    const { data: allClearances, error: acError } = await supabase
      .from("clearances")
      .select("clearance_id, school_year, semester, clearance_type, status, campus_id")
      .eq("campus_id", campusId);

    if (acError) {
      return NextResponse.json(
        { error: `Failed to fetch clearances: ${acError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      officeKey,
      campusName,
      campusId,
      clearanceOfficesForThisOffice: clearanceOffices || [],
      allClearancesForThisCampus: allClearances || [],
      summary: {
        totalOfficeAssignments: (clearanceOffices || []).length,
        totalCampusClearances: (allClearances || []).length,
        openClearances: (allClearances || []).filter((c: any) => c.status === "open").length,
      }
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
