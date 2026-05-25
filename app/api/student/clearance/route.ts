import { NextResponse } from "next/server";
import { getSession, ROLES } from "@/lib/auth";
import { logServerError } from "@/lib/logging";
import { mockStudentClearance } from "@/lib/mock-data";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.role !== ROLES.STUDENT) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    // TODO: replace with Supabase query
    return NextResponse.json({ data: mockStudentClearance });
  } catch (error) {
    logServerError("api.student.clearance", error, { uid: session.uid });
    return NextResponse.json(
      { error: "Failed to fetch clearance." },
      { status: 500 }
    );
  }
}
