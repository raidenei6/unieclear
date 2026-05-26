import { NextResponse } from "next/server";
import { getSession, ROLES } from "@/lib/auth";
import { listClearancesByCampus } from "@/lib/data/clearances";
import { logServerError } from "@/lib/logging";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.role !== ROLES.REGISTRAR) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const clearances = listClearancesByCampus(session.campus);
    return NextResponse.json({ data: clearances });
  } catch (error) {
    logServerError("api.registrar.clearances", error, { uid: session.uid });
    return NextResponse.json(
      { error: "Failed to fetch clearances." },
      { status: 500 }
    );
  }
}
