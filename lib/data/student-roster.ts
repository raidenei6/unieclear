import { parseStudentRosterText } from "@/lib/parsers/student-roster-parser";
import { isSupabaseServiceConfigured } from "@/lib/supabase/admin";
import type { StudentRosterEntry } from "@/types/eclearance";
import {
  getRosterStatsFromSupabase,
  getRosterStudentFromSupabase,
  listStudentRosterFromSupabase,
  upsertStudentRosterToSupabase,
  clearCampusRosterFromSupabase,
} from "@/lib/data/student-roster-supabase";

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

function hydrateMemoryFromEntries(
  campus: string,
  entries: StudentRosterEntry[]
): void {
  const map = campusMap(campus);
  for (const entry of entries) {
    const existing = map.get(entry.schoolId);
    map.set(entry.schoolId, {
      ...entry,
      hasAccount: entry.hasAccount ?? existing?.hasAccount ?? false,
    });
  }
}

export async function importStudentRosterEntries(
  campus: string,
  entries: StudentRosterEntry[],
  schoolYear?: string,
  semester?: string
): Promise<{ imported: number; updated: number; total: number }> {
  if (isSupabaseServiceConfigured()) {
    const result = await upsertStudentRosterToSupabase(campus, entries, schoolYear, semester);
    const listed = await listStudentRosterFromSupabase(campus);
    rosterByCampus.set(campus, new Map(listed.map((s) => [s.schoolId, s])));
    return result;
  }

  return mergeRosterEntries(campus, entries);
}

export function importStudentRoster(
  campus: string,
  rawText: string
): { imported: number; updated: number; total: number } {
  const parsed = parseStudentRosterText(rawText, campus);
  return mergeRosterEntries(campus, parsed);
}

/** Permanently removes every uploaded student for a campus. Returns the count. */
export async function clearStudentRoster(campus: string): Promise<number> {
  if (isSupabaseServiceConfigured()) {
    const removed = await clearCampusRosterFromSupabase(campus);
    rosterByCampus.delete(campus);
    return removed;
  }

  const map = campusMap(campus);
  const size = map.size;
  map.clear();
  return size;
}

export async function getRosterStudent(
  schoolId: string,
  campus: string
): Promise<StudentRosterEntry | null> {
  const cached = campusMap(campus).get(schoolId.trim());
  if (cached) {
    return cached;
  }

  if (isSupabaseServiceConfigured()) {
    const fromDb = await getRosterStudentFromSupabase(schoolId, campus);
    if (fromDb) {
      campusMap(campus).set(fromDb.schoolId, fromDb);
    }
    return fromDb;
  }

  return null;
}

export async function listRosterStudents(
  campus: string,
  filters: { q?: string; course?: string; year?: string } = {}
): Promise<StudentRosterEntry[]> {
  if (isSupabaseServiceConfigured()) {
    const fromDb = await listStudentRosterFromSupabase(campus, filters);
    hydrateMemoryFromEntries(campus, fromDb);
    return fromDb;
  }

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

export async function getRosterStats(campus: string): Promise<{
  total: number;
  withAccount: number;
}> {
  if (isSupabaseServiceConfigured()) {
    return getRosterStatsFromSupabase(campus);
  }

  const entries = [...campusMap(campus).values()];
  return {
    total: entries.length,
    withAccount: entries.filter((e) => e.hasAccount).length,
  };
}

export function markRosterHasAccount(schoolId: string, campus: string): void {
  const entry = campusMap(campus).get(schoolId.trim());
  if (entry) {
    entry.hasAccount = true;
  }
}

export function clearRosterHasAccount(schoolId: string, campus: string): void {
  const entry = campusMap(campus).get(schoolId.trim());
  if (entry) {
    entry.hasAccount = false;
  }
}

export function rosterDisplayName(entry: StudentRosterEntry): string {
  const middle = entry.middleName ? ` ${entry.middleName}` : "";
  return `${entry.lastName}, ${entry.firstName}${middle}`;
}

/** Students available for office clearance (all uploaded roster). */
export async function listRosterForClearance(campus: string): Promise<
  {
    studentId: string;
    name: string;
    course: string;
    year: string;
  }[]
> {
  const students = await listRosterStudents(campus);
  return students.map((s) => ({
    studentId: s.schoolId,
    name: rosterDisplayName(s),
    course: s.course,
    year: s.yearLevel,
  }));
}
