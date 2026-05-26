import { NextResponse } from "next/server";
import { getSession, ROLES } from "@/lib/auth";
import { getAdminDashboardStats } from "@/lib/data/admin-users";
import { logServerError } from "@/lib/logging";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.role !== ROLES.ADMIN) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    return NextResponse.json({
      data: getAdminDashboardStats(session.campus),
    });
  } catch (error) {
    logServerError("api.admin.dashboard", error, { uid: session.uid });
    return NextResponse.json(
      { error: "Failed to fetch dashboard stats." },
      { status: 500 }
    );
  }
}
