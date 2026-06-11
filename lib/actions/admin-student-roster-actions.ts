"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import {
  importStudentRosterEntries,
  clearStudentRoster,
} from "@/lib/data/student-roster";
import { requireAdmin } from "@/lib/middleware/auth";
import { logServerError } from "@/lib/logging";
import {
  isAllowedRosterFile,
  parseStudentRosterExcel,
} from "@/lib/parsers/student-roster-excel";
import type { RosterImportResult } from "@/types/eclearance";

const MAX_FILE_BYTES = 10 * 1024 * 1024;

export async function uploadStudentRosterFile(
  formData: FormData
): Promise<RosterImportResult> {
  await requireAdmin();
  const session = await getSession();
  const campus = session?.campus;
  if (!campus) {
    throw new Error("Your account has no assigned campus.");
  }

  const file = formData.get("file");
  if (!file || !(file instanceof File)) {
    throw new Error("Choose an Excel file (.xlsx, .xls) or .csv to upload.");
  }

  const schoolYear = formData.get("schoolYear") as string;
  const semester = formData.get("semester") as string;

  if (!schoolYear || !semester) {
    throw new Error("School year and semester are required.");
  }

  if (!isAllowedRosterFile(file.name)) {
    throw new Error("Only .xlsx, .xls, or .csv files are supported.");
  }

  if (file.size > MAX_FILE_BYTES) {
    throw new Error("File is too large. Maximum size is 10 MB.");
  }

  if (file.size === 0) {
    throw new Error("The selected file is empty.");
  }

  try {
    const buffer = await file.arrayBuffer();
    const entries = parseStudentRosterExcel(buffer, campus, file.name);
    const result = await importStudentRosterEntries(campus, entries, schoolYear, semester);

    if (result.imported === 0 && result.updated === 0) {
      throw new Error("No students were imported from this file.");
    }

    revalidatePath("/admin/students");
    revalidatePath("/admin/dashboard");
    revalidatePath("/office/dashboard");
    revalidatePath("/registrar/dashboard");

    return result;
  } catch (error) {
    logServerError("admin.students.uploadFile", error);
    throw error;
  }
}

export async function clearStudentRosterFile(): Promise<{ removed: number }> {
  await requireAdmin();
  const session = await getSession();
  const campus = session?.campus;
  if (!campus) {
    throw new Error("Your account has no assigned campus.");
  }

  try {
    const removed = await clearStudentRoster(campus);

    revalidatePath("/admin/students");
    revalidatePath("/admin/dashboard");
    revalidatePath("/office/dashboard");
    revalidatePath("/registrar/dashboard");

    return { removed };
  } catch (error) {
    logServerError("admin.students.clearRoster", error);
    throw error;
  }
}
