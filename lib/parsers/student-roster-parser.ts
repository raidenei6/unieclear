import { parseRowsToRoster } from "@/lib/parsers/student-roster-rows";
import type { StudentRosterEntry } from "@/types/eclearance";

/** Parse pasted tab-separated student list (legacy). */
export function parseStudentRosterText(
  rawText: string,
  campus: string
): StudentRosterEntry[] {
  const lines = rawText.split(/\r?\n/);
  const rows: unknown[][] = lines
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split("\t"));

  return parseRowsToRoster(rows, campus);
}
