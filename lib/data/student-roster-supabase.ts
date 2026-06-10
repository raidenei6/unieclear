import { CAMPUS_ID_BY_NAME } from "@/lib/constants";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseRosterDob } from "@/lib/supabase/roster-dob";
import type { StudentRosterEntry } from "@/types/eclearance";

type StudentRow = {
  school_id: number;
  c_admin_id: string;
  campus_id: number;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  sex: "M" | "F";
  dob: string;
  college: string;
  course: string;
  year_level: string;
  address: string;
  status: "active" | "inactive";
  email: string | null;
};

type StudentDbRow = StudentRow & {
  auth_user_id: string | null;
  roster_period_id: number | null;
};

export type RosterMergeCounts = {
  imported: number;
  updated: number;
  total: number;
};

async function resolveCampusContext(campusName: string): Promise<{
  campusId: number;
  cAdminId: string;
}> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  let campusId = CAMPUS_ID_BY_NAME[campusName];

  if (!campusId) {
    const { data: campusRow, error: campusError } = await supabase
      .from("campuses")
      .select("id")
      .eq("name", campusName)
      .maybeSingle();

    if (campusError) {
      throw new Error(campusError.message);
    }
    if (!campusRow) {
      throw new Error(`Campus "${campusName}" was not found in the database.`);
    }
    campusId = campusRow.id;
  }

  const { data: adminRow, error: adminError } = await supabase
    .from("campus_admins")
    .select("c_admin_id")
    .eq("campus_id", campusId)
    .limit(1)
    .maybeSingle();

  if (adminError) {
    throw new Error(adminError.message);
  }
  if (!adminRow?.c_admin_id) {
    throw new Error(
      `No campus admin is registered for "${campusName}". Run supabase/seed.sql or create a campus admin first.`
    );
  }

  return { campusId, cAdminId: adminRow.c_admin_id };
}

function entryToRow(
  entry: StudentRosterEntry,
  ctx: { campusId: number; cAdminId: string }
): StudentRow {
  return {
    school_id: Number.parseInt(entry.schoolId, 10),
    c_admin_id: ctx.cAdminId,
    campus_id: ctx.campusId,
    last_name: entry.lastName,
    first_name: entry.firstName,
    middle_name: entry.middleName ?? null,
    sex: entry.sex,
    dob: parseRosterDob(entry.dateOfBirth),
    college: entry.college || "—",
    course: entry.course || "—",
    year_level: entry.yearLevel || "—",
    address: entry.address || "—",
    status: "active",
    email: entry.email ?? null,
  };
}

function rowToEntry(
  row: StudentDbRow,
  campusName: string,
  periodMap: Map<number, { school_year: string; semester: string }>
): StudentRosterEntry {
  const rosterPeriod = row.roster_period_id ? periodMap.get(row.roster_period_id) : null;
  return {
    schoolId: String(row.school_id),
    lastName: row.last_name,
    firstName: row.first_name,
    middleName: row.middle_name ?? undefined,
    sex: row.sex,
    address: row.address,
    dateOfBirth: row.dob,
    college: row.college,
    course: row.course,
    yearLevel: row.year_level,
    campus: campusName,
    hasAccount: Boolean(row.auth_user_id),
    schoolYear: rosterPeriod?.school_year,
    semester: rosterPeriod?.semester,
    email: row.email ?? undefined,
  };
}

export async function upsertStudentRosterToSupabase(
  campusName: string,
  entries: StudentRosterEntry[],
  schoolYear?: string,
  semester?: string
): Promise<RosterMergeCounts> {
  if (entries.length === 0) {
    return { imported: 0, updated: 0, total: 0 };
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const ctx = await resolveCampusContext(campusName);
  const schoolIds = entries.map((e) => Number.parseInt(e.schoolId, 10));

  // Get or create roster period if school year and semester are provided
  let rosterPeriodId: number | null = null;
  if (schoolYear && semester) {
    const { data: existingPeriod, error: periodError } = await supabase
      .from("student_roster_periods")
      .select("roster_period_id")
      .eq("school_year", schoolYear)
      .eq("semester", semester)
      .eq("campus", campusName)
      .maybeSingle();

    if (periodError) {
      throw new Error(periodError.message);
    }

    if (existingPeriod) {
      rosterPeriodId = existingPeriod.roster_period_id;
    } else {
      const { data: newPeriod, error: insertError } = await supabase
        .from("student_roster_periods")
        .insert({
          school_year: schoolYear,
          semester: semester,
          campus: campusName,
        })
        .select("roster_period_id")
        .single();

      if (insertError) {
        throw new Error(insertError.message);
      }

      rosterPeriodId = newPeriod.roster_period_id;
    }
  }

  const { data: existingRows, error: existingError } = await supabase
    .from("students")
    .select("school_id")
    .eq("campus_id", ctx.campusId)
    .in("school_id", schoolIds);

  if (existingError) {
    throw new Error(existingError.message);
  }

  const existingIds = new Set(
    (existingRows ?? []).map((r) => String(r.school_id))
  );

  let imported = 0;
  let updated = 0;
  for (const entry of entries) {
    if (existingIds.has(entry.schoolId)) {
      updated++;
    } else {
      imported++;
    }
  }

  const rows = entries.map((e) => ({
    ...entryToRow(e, ctx),
    roster_period_id: rosterPeriodId,
  }));
  const BATCH = 200;

  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH);
    const { error } = await supabase.from("students").upsert(batch, {
      onConflict: "school_id",
      ignoreDuplicates: false,
    });
    if (error) {
      throw new Error(error.message);
    }
  }

  const { count, error: countError } = await supabase
    .from("students")
    .select("*", { count: "exact", head: true })
    .eq("campus_id", ctx.campusId);

  if (countError) {
    throw new Error(countError.message);
  }

  return {
    imported,
    updated,
    total: count ?? rows.length,
  };
}

export async function listStudentRosterFromSupabase(
  campusName: string,
  filters: { q?: string; course?: string; year?: string } = {}
): Promise<StudentRosterEntry[]> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const { campusId } = await resolveCampusContext(campusName);

  const { data, error } = await supabase
    .from("students")
    .select(
      "school_id, last_name, first_name, middle_name, sex, dob, college, course, year_level, address, auth_user_id, email, roster_period_id"
    )
    .eq("campus_id", campusId)
    .order("last_name", { ascending: true })
    .order("first_name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  // Fetch all roster periods for this campus
  const { data: rosterPeriods, error: periodsError } = await supabase
    .from("student_roster_periods")
    .select("roster_period_id, school_year, semester")
    .eq("campus", campusName);

  if (periodsError) {
    throw new Error(periodsError.message);
  }

  // Create a map of roster_period_id to school_year and semester
  const periodMap = new Map(
    (rosterPeriods ?? []).map((p) => [
      p.roster_period_id,
      { school_year: p.school_year, semester: p.semester },
    ])
  );

  let result = (data ?? []).map((row) =>
    rowToEntry(row as StudentDbRow, campusName, periodMap)
  );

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

  return result;
}

export async function getRosterStatsFromSupabase(campusName: string): Promise<{
  total: number;
  withAccount: number;
}> {
  const students = await listStudentRosterFromSupabase(campusName);
  return {
    total: students.length,
    withAccount: students.filter((s) => s.hasAccount).length,
  };
}

export async function getRosterStudentFromSupabase(
  schoolId: string,
  campusName: string
): Promise<StudentRosterEntry | null> {
  const supabase = createAdminClient();
  if (!supabase) {
    return null;
  }

  const { campusId } = await resolveCampusContext(campusName);
  const id = Number.parseInt(schoolId.trim(), 10);
  if (Number.isNaN(id)) {
    return null;
  }

  const { data, error } = await supabase
    .from("students")
    .select(
      "school_id, last_name, first_name, middle_name, sex, dob, college, course, year_level, address, auth_user_id, email, roster_period_id"
    )
    .eq("campus_id", campusId)
    .eq("school_id", id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    return null;
  }

  // Fetch all roster periods for this campus
  const { data: rosterPeriods, error: periodsError } = await supabase
    .from("student_roster_periods")
    .select("roster_period_id, school_year, semester")
    .eq("campus", campusName);

  if (periodsError) {
    throw new Error(periodsError.message);
  }

  // Create a map of roster_period_id to school_year and semester
  const periodMap = new Map(
    (rosterPeriods ?? []).map((p) => [
      p.roster_period_id,
      { school_year: p.school_year, semester: p.semester },
    ])
  );

  return rowToEntry(data as StudentDbRow, campusName, periodMap);
}
