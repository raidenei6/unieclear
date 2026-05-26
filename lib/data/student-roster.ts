import { parseStudentRosterText } from "@/lib/parsers/student-roster-parser";
import type { StudentRosterEntry } from "@/types/eclearance";

const rosterByCampus = new Map<string, Map<string, StudentRosterEntry>>();

function campusMap(campus: string): Map<string, StudentRosterEntry> {
  let map = rosterByCampus.get(campus);
  if (!map) {
    map = new Map();
    rosterByCampus.set(campus, map);
  }
  return map;
}

function mergeRosterEntries(
  campus: string,
  parsed: StudentRosterEntry[]
): { imported: number; updated: number; total: number } {
  const map = campusMap(campus);
  let imported = 0;
  let updated = 0;

  for (const entry of parsed) {
    if (map.has(entry.schoolId)) {
      map.set(entry.schoolId, {
        ...entry,
        hasAccount: map.get(entry.schoolId)?.hasAccount,
      });
      updated++;
    } else {
      map.set(entry.schoolId, { ...entry, hasAccount: false });
      imported++;
    }
  }

  return { imported, updated, total: map.size };
}

export function importStudentRosterEntries(
  campus: string,
  entries: StudentRosterEntry[]
): { imported: number; updated: number; total: number } {
  return mergeRosterEntries(campus, entries);
}

export function importStudentRoster(
  campus: string,
  rawText: string
): { imported: number; updated: number; total: number } {
  const parsed = parseStudentRosterText(rawText, campus);
  return mergeRosterEntries(campus, parsed);
}

export function getRosterStudent(
  schoolId: string,
  campus: string
): StudentRosterEntry | null {
  return campusMap(campus).get(schoolId.trim()) ?? null;
}

export function markRosterHasAccount(schoolId: string, campus: string): void {
  const entry = campusMap(campus).get(schoolId.trim());
  if (entry) {
    entry.hasAccount = true;
  }
}

export function listRosterStudents(
  campus: string,
  filters: { q?: string; course?: string; year?: string } = {}
): StudentRosterEntry[] {
  let result = [...campusMap(campus).values()];

  const q = filters.q?.trim().toLowerCase();
  if (q) {
    result = result.filter(
      (s) =>
        s.schoolId.includes(q) ||
        s.lastName.toLowerCase().includes(q) ||
        s.firstName.toLowerCase().includes(q) ||
        s.course.toLowerCase().includes(q)
    );
  }

  if (filters.course && filters.course !== "all") {
    result = result.filter((s) => s.course === filters.course);
  }

  if (filters.year && filters.year !== "all") {
    result = result.filter((s) => s.yearLevel === filters.year);
  }

  return result.sort((a, b) =>
    a.lastName.localeCompare(b.lastName, undefined, { sensitivity: "base" })
  );
}

export function getRosterStats(campus: string): {
  total: number;
  withAccount: number;
} {
  const entries = [...campusMap(campus).values()];
  return {
    total: entries.length,
    withAccount: entries.filter((e) => e.hasAccount).length,
  };
}

export function rosterDisplayName(entry: StudentRosterEntry): string {
  const middle = entry.middleName ? ` ${entry.middleName}` : "";
  return `${entry.lastName}, ${entry.firstName}${middle}`;
}

/** Students available for office clearance (all uploaded roster). */
export function listRosterForClearance(campus: string): {
  studentId: string;
  name: string;
  course: string;
  year: string;
}[] {
  return listRosterStudents(campus).map((s) => ({
    studentId: s.schoolId,
    name: rosterDisplayName(s),
    course: s.course,
    year: s.yearLevel,
  }));
}
