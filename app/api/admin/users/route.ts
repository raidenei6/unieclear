import { NextRequest, NextResponse } from "next/server";
import { getSession, ROLES } from "@/lib/auth";
import { listAdminUsers } from "@/lib/data/admin-users";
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
    const users = listAdminUsers(
      {
        q: sp.get("q") ?? undefined,
        role: sp.get("role") ?? undefined,
        campus: sp.get("campus") ?? undefined,
        status: sp.get("status") ?? undefined,
      },
      session.campus
    );

    return NextResponse.json({ data: users });
  } catch (error) {
    logServerError("api.admin.users", error, { uid: session.uid });
    return NextResponse.json(
      { error: "Failed to fetch users." },
      { status: 500 }
    );
  }
}
