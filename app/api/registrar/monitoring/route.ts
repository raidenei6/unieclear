import { NextRequest, NextResponse } from "next/server";
import { getSession, ROLES } from "@/lib/auth";
import { logServerError } from "@/lib/logging";
import { listMonitoringStudentsDirect, listRosterPeriodsByCampusDirect, getActiveClearanceDirect } from "@/lib/supabase/queries";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.role !== ROLES.REGISTRAR) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!session.campus) {
    return NextResponse.json(
      { error: "Registrar campus is not assigned." },
      { status: 403 }
    );
  }

  try {
    const sp = req.nextUrl.searchParams;
    const schoolYear = sp.get("schoolYear");
    const semester = sp.get("semester");
    const clearanceType = sp.get("clearanceType");
    const q = sp.get("q")?.toLowerCase();
    const course = sp.get("course")?.toLowerCase();
    const year = sp.get("year")?.toLowerCase();
    const status = sp.get("status")?.toLowerCase();
    const pendingOffice = sp.get("pendingOffice")?.toLowerCase();

    console.log('Monitoring API params:', { schoolYear, semester, clearanceType, q, course, year, status, pendingOffice });

    // If no school year/semester specified, get the active clearance
    let targetSchoolYear = schoolYear;
    let targetSemester = semester;
    let targetClearanceType = clearanceType;

    if (!targetSchoolYear || !targetSemester) {
      const activeClearance = await getActiveClearanceDirect(session.campus);
      if (activeClearance) {
        targetSchoolYear = activeClearance.school_year;
        targetSemester = activeClearance.semester;
        // Only use active clearance's type if user hasn't explicitly selected one
        if (!targetClearanceType) {
          targetClearanceType = activeClearance.clearance_type;
        }
      } else {
        return NextResponse.json({ 
          data: [], 
          campus: session.campus,
          schoolYear: null,
          semester: null,
          clearanceType: null,
          availablePeriods: []
        });
      }
    }
    
    // If clearance type is selected but no school year/semester, find the most recent clearance of that type
    if (targetClearanceType && (!targetSchoolYear || !targetSemester)) {
      const { createAdminClient } = await import("@/lib/supabase/admin");
      const { CAMPUS_ID_BY_NAME } = await import("@/lib/constants");
      const supabase = createAdminClient();
      if (!supabase) {
        return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
      }
      const campusId = CAMPUS_ID_BY_NAME[session.campus];
      
      const { data: clearance } = await supabase
        .from("clearances")
        .select("school_year, semester")
        .eq("campus_id", campusId)
        .eq("clearance_type", targetClearanceType.toLowerCase())
        .order("clearance_id", { ascending: false })
        .limit(1)
        .maybeSingle();
      
      if (clearance) {
        targetSchoolYear = clearance.school_year;
        targetSemester = clearance.semester;
      }
    }

    // Ensure we have school year and semester before querying
    if (!targetSchoolYear || !targetSemester) {
      return NextResponse.json({ 
        data: [], 
        campus: session.campus,
        schoolYear: null,
        semester: null,
        clearanceType: targetClearanceType,
        availablePeriods: []
      });
    }

    let students = await listMonitoringStudentsDirect(
      session.campus,
      targetSchoolYear,
      targetSemester,
      targetClearanceType
    );

    // Apply filters
    if (q) {
      students = students.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.studentId.toLowerCase().includes(q)
      );
    }

    if (course) {
      students = students.filter((s) => s.course.toLowerCase().includes(course));
    }

    if (year) {
      students = students.filter((s) => s.year.toLowerCase().includes(year));
    }

    if (status) {
      if (status === "completed") {
        students = students.filter((s) => {
          const progress = Math.round((s.cleared / s.totalOffices) * 100);
          return progress === 100;
        });
      } else if (status === "in-progress") {
        students = students.filter((s) => {
          const progress = Math.round((s.cleared / s.totalOffices) * 100);
          return progress > 0 && progress < 100 && s.notCleared === 0;
        });
      } else if (status === "issues") {
        students = students.filter((s) => s.notCleared > 0);
      } else if (status === "not-started") {
        students = students.filter((s) => s.cleared === 0);
      }
    }

    if (pendingOffice) {
      students = students.filter((s) =>
        s.officeStatuses.some(
          (os) => os.officeName.toLowerCase().includes(pendingOffice) && os.status === "Pending"
        )
      );
    }

    // Get available periods for the UI
    const availablePeriods = await listRosterPeriodsByCampusDirect(session.campus);

    return NextResponse.json({ 
      data: students, 
      campus: session.campus,
      schoolYear: targetSchoolYear,
      semester: targetSemester,
      clearanceType: targetClearanceType,
      availablePeriods
    });
  } catch (error) {
    logServerError("api.registrar.monitoring", error, { uid: session.uid });
    return NextResponse.json(
      { error: "Failed to fetch monitoring data." },
      { status: 500 }
    );
  }
}
