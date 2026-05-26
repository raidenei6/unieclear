import { NextResponse } from "next/server";
import { getSession, ROLES } from "@/lib/auth";
import { getSuperAdminDashboardStats } from "@/lib/data/campus-admins";
import { logServerError } from "@/lib/logging";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.role !== ROLES.SUPER_ADMIN) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    return NextResponse.json({ data: getSuperAdminDashboardStats() });
  } catch (error) {
    logServerError("api.super-admin.dashboard", error, { uid: session.uid });
    return NextResponse.json(
      { error: "Failed to fetch dashboard stats." },
      { status: 500 }
    );
  }
}
