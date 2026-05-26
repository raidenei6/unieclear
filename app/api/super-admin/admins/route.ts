import { NextRequest, NextResponse } from "next/server";
import { getSession, ROLES } from "@/lib/auth";
import { listCampusAdmins } from "@/lib/data/campus-admins";
import { logServerError } from "@/lib/logging";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.role !== ROLES.SUPER_ADMIN) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const sp = req.nextUrl.searchParams;
    const admins = listCampusAdmins({
      q: sp.get("q") ?? undefined,
      campus: sp.get("campus") ?? undefined,
      status: sp.get("status") ?? undefined,
    });

    return NextResponse.json({ data: admins });
  } catch (error) {
    logServerError("api.super-admin.admins", error, { uid: session.uid });
    return NextResponse.json(
      { error: "Failed to fetch campus admins." },
      { status: 500 }
    );
  }
}
