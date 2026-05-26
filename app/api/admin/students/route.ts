import { NextRequest, NextResponse } from "next/server";
import { getSession, ROLES } from "@/lib/auth";
import { listStudents } from "@/lib/data/admin-users";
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
    const students = listStudents(
      {
        q: sp.get("q") ?? undefined,
        campus: sp.get("campus") ?? undefined,
        status: sp.get("status") ?? undefined,
        course: sp.get("course") ?? undefined,
        year: sp.get("year") ?? undefined,
      },
      session.campus
    );

    return NextResponse.json({ data: students });
  } catch (error) {
    logServerError("api.admin.students", error, { uid: session.uid });
    return NextResponse.json(
      { error: "Failed to fetch students." },
      { status: 500 }
    );
  }
}
