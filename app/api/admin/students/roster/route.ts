import { NextRequest, NextResponse } from "next/server";
import { getSession, ROLES } from "@/lib/auth";
import {
  getRosterStats,
  listRosterStudents,
} from "@/lib/data/student-roster";
import { logServerError } from "@/lib/logging";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.role !== ROLES.ADMIN) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const sp = req.nextUrl.searchParams;
    const students = listRosterStudents(session.campus, {
      q: sp.get("q") ?? undefined,
      course: sp.get("course") ?? undefined,
      year: sp.get("year") ?? undefined,
    });
    const stats = getRosterStats(session.campus);

    return NextResponse.json({ data: { students, stats } });
  } catch (error) {
    logServerError("api.admin.students.roster", error, { uid: session.uid });
    return NextResponse.json(
      { error: "Failed to fetch student roster." },
      { status: 500 }
    );
  }
}
