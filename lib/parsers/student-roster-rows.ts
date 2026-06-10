import type { StudentRosterEntry } from "@/types/eclearance";

export function normalizeYearLevel(raw: string): string {
  const v = raw.trim().toUpperCase();
  if (v === "1" || v === "I") return "1st Year";
  if (v === "2" || v === "II") return "2nd Year";
  if (v === "3" || v === "III") return "3rd Year";
  if (v === "4" || v === "IV") return "4th Year";
  if (/^\d(st|nd|rd|th)?\s*year$/i.test(v)) return v;
  if (v.includes("Year")) return v;
  return v ? `${v} Year` : v;
}

export function parseSex(raw: string): "M" | "F" {
  const s = raw.trim().toUpperCase();
  return s.startsWith("F") ? "F" : "M";
}

function cellStr(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) {
    return value.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }
  return String(value).trim();
}

export type ColumnMap = {
  schoolId: number;
  email: number;
  lastName: number;
  firstName: number;
  middleName: number;
  sex: number;
  address: number;
  dateOfBirth: number;
  college: number;
  course: number;
  yearLevel: number;
};

export function findColumnMap(headerRow: unknown[]): ColumnMap | null {
  const headers = headerRow.map((c) => cellStr(c).toLowerCase());

  const find = (...patterns: string[]) =>
    headers.findIndex((h) => patterns.some((p) => h.includes(p)));

  const schoolId = find("id no", "id no.", "id number", "student id", "school id", "ismis_id", "ismis id", "ismis");
  const email = find("email");
  const lastName = find("lastname", "last name");
  const firstName = find("firstname", "first name");
  const middleName = find("middlename", "middle name", "middle");
  const sex = find("sex", "gender");
  const address = find("address");
  const dateOfBirth = find("date of birth", "dob", "birth");
  const college = find("college");
  const course = find("course");
  const yearLevel = headers.findIndex(
    (h) => h.includes("year level") || (h === "year" && !h.includes("school"))
  );

  if (schoolId < 0 || lastName < 0 || firstName < 0) return null;

  return {
    schoolId,
    email: email >= 0 ? email : -1,
    lastName,
    firstName,
    middleName: middleName >= 0 ? middleName : -1,
    sex: sex >= 0 ? sex : -1,
    address: address >= 0 ? address : -1,
    dateOfBirth: dateOfBirth >= 0 ? dateOfBirth : -1,
    college: college >= 0 ? college : -1,
    course: course >= 0 ? course : -1,
    yearLevel: yearLevel >= 0 ? yearLevel : -1,
  };
}

function rowToEntry(
  row: unknown[],
  map: ColumnMap,
  campus: string
): StudentRosterEntry | null {
  const schoolId = cellStr(row[map.schoolId]).replace(/\D/g, "");
  if (!/^\d{5,10}$/.test(schoolId)) return null;

  const lastName = cellStr(row[map.lastName]);
  const firstName = cellStr(row[map.firstName]);
  if (!lastName || !firstName) return null;

  const email = map.email >= 0 ? cellStr(row[map.email]).trim() : "";
  const middleName =
    map.middleName >= 0 ? cellStr(row[map.middleName]) || undefined : undefined;
  const sex = map.sex >= 0 ? parseSex(cellStr(row[map.sex])) : "M";
  const address = map.address >= 0 ? cellStr(row[map.address]) : "";
  const dateOfBirth =
    map.dateOfBirth >= 0 ? cellStr(row[map.dateOfBirth]) : "";
  const college = map.college >= 0 ? cellStr(row[map.college]) : "";
  const course = map.course >= 0 ? cellStr(row[map.course]) : "";
  const yearLevel =
    map.yearLevel >= 0
      ? normalizeYearLevel(cellStr(row[map.yearLevel]))
      : "";

  return {
    schoolId,
    lastName,
    firstName,
    middleName,
    sex,
    address,
    dateOfBirth,
    college,
    course,
    yearLevel,
    campus,
    email: email || undefined,
  };
}

export function parseRowsToRoster(
  rows: unknown[][],
  campus: string
): StudentRosterEntry[] {
  let columnMap: ColumnMap | null = null;
  const results: StudentRosterEntry[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((c) => cellStr(c) === "")) continue;

    if (!columnMap) {
      const map = findColumnMap(row);
      if (map) {
        columnMap = map;
        continue;
      }
    }

    if (!columnMap) continue;

    const entry = rowToEntry(row, columnMap, campus);
    if (!entry || seen.has(entry.schoolId)) continue;

    seen.add(entry.schoolId);
    results.push(entry);
  }

  if (!columnMap && rows.length > 0) {
    const fallbackMap: ColumnMap = {
      schoolId: 1,
      email: 2,
      lastName: 3,
      firstName: 4,
      middleName: 5,
      sex: 6,
      address: 7,
      dateOfBirth: 8,
      college: 9,
      course: 10,
      yearLevel: 11,
    };
    for (const row of rows) {
      const entry = rowToEntry(row, fallbackMap, campus);
      if (!entry || seen.has(entry.schoolId)) continue;
      seen.add(entry.schoolId);
      results.push(entry);
    }
  }

  return results;
}
