import * as XLSX from "xlsx";
import { parseRowsToRoster } from "@/lib/parsers/student-roster-rows";
import type { StudentRosterEntry } from "@/types/eclearance";

const ALLOWED_EXTENSIONS = [".xlsx", ".xls", ".csv"];

export function isAllowedRosterFile(filename: string): boolean {
  const lower = filename.toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function parseStudentRosterExcel(
  buffer: ArrayBuffer,
  campus: string,
  filename?: string
): StudentRosterEntry[] {
  const isCsv = filename?.toLowerCase().endsWith(".csv");
  const workbook = XLSX.read(buffer, {
    type: "array",
    cellDates: true,
    raw: false,
  });

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error("The Excel file has no worksheets.");
  }

  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
    dateNF: isCsv ? undefined : "mmm d, yyyy",
  }) as unknown[][];

  const entries = parseRowsToRoster(rows, campus);
  if (entries.length === 0) {
    throw new Error(
      "No student rows found. Use the BISU template with columns: #, ismis_id, email, last_name, first_name, middle_name, sex, address, dob, college, course, year_level."
    );
  }

  return entries;
}
