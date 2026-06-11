import { CAMPUS_ID_BY_NAME, CAMPUS_NAME_BY_ID } from "@/lib/constants";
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

  // A School ID is unique university-wide, but students.school_id is the bare
  // primary key, so an upsert on a colliding ID would silently overwrite the row
  // and reassign its campus_id to this campus — making the other campus's student
  // vanish from their roster. Refuse the upload if any ID already belongs to a
  // DIFFERENT campus, and report which ones so the admin can fix the file.
  const { data: foreignRows, error: foreignError } = await supabase
    .from("students")
    .select("school_id, campus_id")
    .in("school_id", schoolIds)
    .neq("campus_id", ctx.campusId);

  if (foreignError) {
    throw new Error(foreignError.message);
  }

  if (foreignRows && foreignRows.length > 0) {
    const clash = foreignRows
      .map(
        (r) =>
          `${r.school_id} (already at ${
            CAMPUS_NAME_BY_ID[r.campus_id] ?? `campus ${r.campus_id}`
          })`
      )
      .join(", ");
    throw new Error(
      `Upload blocked: ${foreignRows.length} School ID(s) already belong to another campus: ${clash}. ` +
        `A School ID can only exist at one campus. Remove or correct these rows and re-upload.`
    );
  }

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

  // Determine which uploaded students are already part of THIS period, so the
  // imported/updated counts reflect membership in the selected period rather
  // than merely whether the student exists somewhere in the campus.
  let existingForPeriod: Set<string>;
  if (rosterPeriodId) {
    const { data: existingMembers, error: membersError } = await supabase
      .from("student_roster_members")
      .select("school_id")
      .eq("roster_period_id", rosterPeriodId)
      .in("school_id", schoolIds);

    if (membersError) {
      throw new Error(membersError.message);
    }

    existingForPeriod = new Set(
      (existingMembers ?? []).map((r) => String(r.school_id))
    );
  } else {
    const { data: existingRows, error: existingError } = await supabase
      .from("students")
      .select("school_id")
      .eq("campus_id", ctx.campusId)
      .in("school_id", schoolIds);

    if (existingError) {
      throw new Error(existingError.message);
    }

    existingForPeriod = new Set(
      (existingRows ?? []).map((r) => String(r.school_id))
    );
  }

  let imported = 0;
  let updated = 0;
  for (const entry of entries) {
    if (existingForPeriod.has(entry.schoolId)) {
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

  // Record per-period membership. This ADDS the students to the selected
  // period without removing them from any other period they belong to, so
  // re-importing one school year / semester never empties another.
  if (rosterPeriodId) {
    const memberRows = schoolIds.map((schoolId) => ({
      roster_period_id: rosterPeriodId,
      school_id: schoolId,
      campus_id: ctx.campusId,
    }));

    for (let i = 0; i < memberRows.length; i += BATCH) {
      const batch = memberRows.slice(i, i + BATCH);
      const { error } = await supabase
        .from("student_roster_members")
        .upsert(batch, {
          onConflict: "roster_period_id,school_id",
          ignoreDuplicates: true,
        });
      if (error) {
        throw new Error(error.message);
      }
    }

    // Sync the period to exactly the uploaded list. First find members of THIS
    // period who are no longer in the file.
    const { data: droppedRows, error: droppedError } = await supabase
      .from("student_roster_members")
      .select("school_id")
      .eq("roster_period_id", rosterPeriodId)
      .not("school_id", "in", `(${schoolIds.join(",")})`);

    if (droppedError) {
      throw new Error(droppedError.message);
    }

    const droppedIds = (droppedRows ?? []).map((r) => Number(r.school_id));

    if (droppedIds.length > 0) {
      // Remove their membership in THIS period.
      const { error: pruneError } = await supabase
        .from("student_roster_members")
        .delete()
        .eq("roster_period_id", rosterPeriodId)
        .in("school_id", droppedIds);

      if (pruneError) {
        throw new Error(pruneError.message);
      }

      // Any dropped student who still belongs to another period stays. The rest
      // are orphaned, so delete their student rows entirely — re-uploading a
      // smaller file is a true replace. Cascades remove clearances, holds,
      // cleared records, and violations (see migration 021).
      const { data: stillMembers, error: stillError } = await supabase
        .from("student_roster_members")
        .select("school_id")
        .in("school_id", droppedIds);

      if (stillError) {
        throw new Error(stillError.message);
      }

      const keep = new Set((stillMembers ?? []).map((r) => Number(r.school_id)));
      const orphanIds = droppedIds.filter((id) => !keep.has(id));

      if (orphanIds.length > 0) {
        const { error: deleteError } = await supabase
          .from("students")
          .delete()
          .eq("campus_id", ctx.campusId)
          .in("school_id", orphanIds);

        if (deleteError) {
          throw new Error(deleteError.message);
        }
      }
    }
  }

  const { count, error: countError } = await supabase
    .from("students")
    .select("*", { count: "exact", head: true })
    .eq("campus_id", ctx.campusId);

  if (countError) {
    throw new Error(countError.message);
  }

  // Keep a matching OPEN clearance in sync with the uploaded roster: add newly
  // imported students and remove students that were dropped from the file. A
  // clearance only snapshots students that existed when the registrar opened it,
  // so without this the office/faculty evaluation tables would drift from the
  // roster. No-op when no open clearance matches this school year / semester.
  if (schoolYear && semester) {
    await syncOpenClearanceRoster(
      ctx.campusId,
      schoolYear,
      semester,
      schoolIds
    );
  }

  return {
    imported,
    updated,
    total: count ?? rows.length,
  };
}

/**
 * Permanently removes every uploaded student for a campus, across all roster
 * periods. Deleting the student rows cascades to their clearance records
 * (student_clearances → statuses → holds/cleared). Per-period membership rows
 * have no FK to students, so they are removed first. Returns how many students
 * were deleted.
 */
export async function clearCampusRosterFromSupabase(
  campusName: string
): Promise<number> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const { campusId } = await resolveCampusContext(campusName);

  const { count } = await supabase
    .from("students")
    .select("*", { count: "exact", head: true })
    .eq("campus_id", campusId);

  // Remove per-period membership rows (no cascade from students).
  const { error: membersError } = await supabase
    .from("student_roster_members")
    .delete()
    .eq("campus_id", campusId);

  if (membersError) {
    throw new Error(membersError.message);
  }

  // Delete the students themselves; clearance data cascades away.
  const { error: studentsError } = await supabase
    .from("students")
    .delete()
    .eq("campus_id", campusId);

  if (studentsError) {
    throw new Error(studentsError.message);
  }

  return count ?? 0;
}

/**
 * Syncs the open clearance for a campus/period to the given roster: inserts the
 * student_clearances + student_clearance_statuses rows for students missing from
 * it, and deletes those no longer in the roster (cascading to their statuses,
 * holds, and cleared records). No-op when no open clearance matches the period.
 */
async function syncOpenClearanceRoster(
  campusId: number,
  schoolYear: string,
  semester: string,
  schoolIds: number[]
): Promise<void> {
  if (schoolIds.length === 0) return;

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  // Find the open clearance for this exact period.
  const { data: clearance, error: clearanceError } = await supabase
    .from("clearances")
    .select("clearance_id")
    .eq("campus_id", campusId)
    .eq("school_year", schoolYear)
    .eq("semester", semester)
    .eq("status", "open")
    .maybeSingle();

  if (clearanceError) {
    throw new Error(clearanceError.message);
  }
  if (!clearance) return;

  // Everyone currently in the clearance.
  const { data: current, error: currentError } = await supabase
    .from("student_clearances")
    .select("student_clearance_id, school_id")
    .eq("clearance_id", clearance.clearance_id);

  if (currentError) {
    throw new Error(currentError.message);
  }

  const uploadSet = new Set(schoolIds.map((id) => Number(id)));
  const currentSet = new Set((current ?? []).map((r) => Number(r.school_id)));

  // Add students that are in the roster but not yet in the clearance.
  const missingIds = schoolIds.filter((id) => !currentSet.has(Number(id)));
  if (missingIds.length > 0) {
    const { data: inserted, error: insertError } = await supabase
      .from("student_clearances")
      .insert(
        missingIds.map((schoolId) => ({
          school_id: schoolId,
          clearance_id: clearance.clearance_id,
          overall_status: "pending",
        }))
      )
      .select("student_clearance_id");

    if (insertError) {
      throw new Error(insertError.message);
    }

    // Create a pending status row for each new student in every office slot.
    const { data: offices, error: officesError } = await supabase
      .from("clearance_offices")
      .select("office_id")
      .eq("clearance_id", clearance.clearance_id);

    if (officesError) {
      throw new Error(officesError.message);
    }

    const statusInserts: Array<{
      student_clearance_id: number;
      office_id: number;
      status: string;
    }> = [];
    for (const sc of inserted ?? []) {
      for (const office of offices ?? []) {
        statusInserts.push({
          student_clearance_id: sc.student_clearance_id,
          office_id: office.office_id,
          status: "pending",
        });
      }
    }

    if (statusInserts.length > 0) {
      const { error: statusesError } = await supabase
        .from("student_clearance_statuses")
        .insert(statusInserts);

      if (statusesError) {
        throw new Error(statusesError.message);
      }
    }
  }

  // Remove students who were dropped from the roster. Deleting the
  // student_clearances row cascades to its statuses, holds, and cleared records.
  const extraClearanceIds = (current ?? [])
    .filter((r) => !uploadSet.has(Number(r.school_id)))
    .map((r) => r.student_clearance_id);

  if (extraClearanceIds.length > 0) {
    const { error: deleteError } = await supabase
      .from("student_clearances")
      .delete()
      .in("student_clearance_id", extraClearanceIds);

    if (deleteError) {
      throw new Error(deleteError.message);
    }
  }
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
