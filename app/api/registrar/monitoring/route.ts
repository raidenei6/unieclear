import { NextRequest, NextResponse } from "next/server";
import { getSession, ROLES } from "@/lib/auth";
import { logServerError } from "@/lib/logging";
import { mockMonitoringStudents } from "@/lib/mock-data";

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
    let students = mockMonitoringStudents.filter(
      (s) => s.campus === session.campus
    );

    const q = sp.get("q")?.toLowerCase();
    if (q) {
      students = students.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.studentId.toLowerCase().includes(q)
      );
    }

    return NextResponse.json({ data: students, campus: session.campus });
  } catch (error) {
    logServerError("api.registrar.monitoring", error, { uid: session.uid });
    return NextResponse.json(
      { error: "Failed to fetch monitoring data." },
      { status: 500 }
    );
  }
}
