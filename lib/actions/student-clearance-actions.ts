"use server";

import { getSession } from "@/lib/auth";
import { getStudentClearanceDirect } from "@/lib/supabase/queries";
import type { StudentClearanceData } from "@/types/eclearance";

export async function getStudentClearanceData(year?: string): Promise<StudentClearanceData> {
  const session = await getSession();
  if (!session) {
    throw new Error("Not authenticated");
  }

  const data = await getStudentClearanceDirect(
    session.uid,
    session.campus,
    { year }
  ) as StudentClearanceData;

  return data;
}
