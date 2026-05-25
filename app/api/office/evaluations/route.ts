import { NextResponse } from "next/server";
import { getSession, ROLES } from "@/lib/auth";
import { logServerError } from "@/lib/logging";
import { mockEvaluationStudents } from "@/lib/mock-data";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.role !== ROLES.OFFICE) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    return NextResponse.json({ data: mockEvaluationStudents });
  } catch (error) {
    logServerError("api.office.evaluations", error, { uid: session.uid });
    return NextResponse.json(
      { error: "Failed to fetch evaluations." },
      { status: 500 }
    );
  }
}
