import { NextResponse } from "next/server";
import { getSession, ROLES } from "@/lib/auth";
import { normalizeSemester } from "@/lib/constants";
import { listOfficeEvaluations } from "@/lib/data/clearances";
import { logServerError } from "@/lib/logging";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.role !== ROLES.OFFICE) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!session.office) {
    return NextResponse.json(
      { error: "Office assignment missing on your account." },
      { status: 400 }
    );
  }

  const { searchParams } = new URL(request.url);
  const schoolYear = searchParams.get("schoolYear") ?? undefined;
  const semesterRaw = searchParams.get("semester") ?? undefined;
  const semester = semesterRaw ? normalizeSemester(semesterRaw) : undefined;

  try {
    const {
      clearance,
      students,
      activeClearance,
      periods,
      canEdit,
      isRosterPreview,
    } = listOfficeEvaluations(session.campus, session.office, {
      schoolYear,
      semester,
    });
    return NextResponse.json({
      data: {
        clearance,
        students,
        activeClearance,
        periods,
        canEdit,
        isRosterPreview,
      },
    });
  } catch (error) {
    logServerError("api.office.evaluations", error, { uid: session.uid });
    return NextResponse.json(
      { error: "Failed to fetch evaluations." },
      { status: 500 }
    );
  }
}
