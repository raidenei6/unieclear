"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/middleware/auth";
import { ROLES } from "@/lib/constants";
import { logServerError } from "@/lib/logging";
import {
  CreateClearanceSchema,
  UpdateClearanceSchema,
} from "@/lib/validators/clearance";
import {
  listClearanceStudentsDirect,
  listClearanceTypeTemplateDirect,
  listRosterStudentsDirect,
  listSavedClearanceTemplatesDirect,
  getSavedTemplateDirect,
  saveClearanceTemplateDirect,
  deleteSavedTemplateDirect,
  listUsersByOfficeAndDesignationDirect,
  listCollegeDeanAssignmentsDirect,
} from "@/lib/supabase/queries";
import type {
  ClearanceCycle,
  ClearanceRoleLine,
  ClearanceType,
  CreateClearanceInput,
  MonitoringStudent,
  RosterStudentPreview,
  UpdateClearanceInput,
} from "@/types/eclearance";

function revalidateClearancePaths() {
  revalidatePath("/registrar/dashboard");
  revalidatePath("/office/dashboard");
  revalidatePath("/registrar/monitoring");
  // Revalidate all office secure routes to clear cached clearance data
  revalidatePath("/office/(secure)/dashboard");
  revalidatePath("/registrar/clearances/create");
}

async function requireRegistrarCampus(): Promise<string> {
  await requireRole(ROLES.REGISTRAR);
  const session = await getSession();
  let campus = session?.campus;
  
  // If session doesn't have campus, try to fetch from profiles table as fallback
  if (!campus) {
    const supabase = createAdminClient();
    if (supabase) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("campus_id")
        .eq("id", session?.uid)
        .maybeSingle();
      
      if (profile?.campus_id) {
        const { CAMPUS_NAME_BY_ID } = await import("@/lib/constants");
        campus = CAMPUS_NAME_BY_ID[profile.campus_id];
      }
    }
  }
  
  if (!campus) {
    throw new Error(
      "Your account has no assigned campus. Contact your administrator to assign a campus to your registrar account."
    );
  }
  return campus;
}

async function getCampusId(campusName: string): Promise<number> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  const { data: campus, error } = await supabase
    .from("campuses")
    .select("id")
    .eq("name", campusName)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch campus: ${error.message}`);
  }

  if (!campus) {
    throw new Error(`Campus "${campusName}" not found.`);
  }

  return campus.id;
}

/**
 * Returns the students the admin imported for a specific school year + semester
 * (the roster period), NOT every student on the campus. A clearance only enrolls
 * the roster the registrar selected, so offices display exactly that period's
 * students. Throws a clear error when no roster has been imported for the period.
 */
async function getRosterStudentsForPeriod(
  campusName: string,
  campusId: number,
  schoolYear: string,
  semester: string
) {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  // Find the imported roster period matching the selected school year + semester.
  const { data: period, error: periodError } = await supabase
    .from("student_roster_periods")
    .select("roster_period_id")
    .eq("campus", campusName)
    .eq("school_year", schoolYear)
    .eq("semester", semester)
    .maybeSingle();

  if (periodError) {
    throw new Error(`Failed to look up roster period: ${periodError.message}`);
  }

  if (!period) {
    throw new Error(
      `No student roster has been imported for ${schoolYear} — Semester ${semester}. ` +
        `Ask the admin to import the roster for this school year and semester first.`
    );
  }

  // Pull the per-period membership the admin import recorded.
  const { data: members, error: membersError } = await supabase
    .from("student_roster_members")
    .select("school_id")
    .eq("roster_period_id", period.roster_period_id)
    .eq("campus_id", campusId);

  if (membersError) {
    throw new Error(`Failed to fetch roster students: ${membersError.message}`);
  }

  if (!members || members.length === 0) {
    throw new Error(
      `The imported roster for ${schoolYear} — Semester ${semester} has no students. ` +
        `Ask the admin to re-import the roster for this period.`
    );
  }

  // Fetch student year levels for filtering
  const schoolIds = members.map((m: any) => m.school_id);
  const { data: studentsData, error: studentsError } = await supabase
    .from("students")
    .select("school_id, year_level")
    .in("school_id", schoolIds);

  if (studentsError) {
    throw new Error(`Failed to fetch student year levels: ${studentsError.message}`);
  }

  const studentYearMap = new Map(
    (studentsData ?? []).map((s: any) => [s.school_id, s.year_level])
  );

  return members.map((m: any) => ({
    school_id: m.school_id,
    year_level: studentYearMap.get(m.school_id),
  }));
}

/**
 * Returns the roster students the admin imported for a given school year +
 * semester so the registrar can preview exactly who a clearance will enroll
 * before creating it. Returns an empty list when no roster matches the period.
 * For graduating clearance type, only 4th year students are included.
 */
export async function previewRosterStudents(
  schoolYear: string,
  semester: string,
  clearanceType?: string
): Promise<RosterStudentPreview[]> {
  const campus = await requireRegistrarCampus();
  const sy = schoolYear.trim();
  const sem = semester.trim();
  if (!sy || !sem) return [];

  try {
    const { students } = await listRosterStudentsDirect(campus, {
      schoolYear: sy,
      semester: sem,
    });
    let filteredStudents = students;
    if (clearanceType === 'graduating') {
      filteredStudents = students.filter(s => s.yearLevel === '4th Year');
    }
    return filteredStudents.map((s) => ({
      schoolId: s.schoolId,
      name: `${s.lastName}, ${s.firstName}`,
      course: s.course,
      year: s.yearLevel,
    }));
  } catch (error) {
    logServerError("registrar.clearances.preview", error);
    throw error;
  }
}

/**
 * Returns the admin-configured default role list for a clearance type so the
 * registrar can edit it before creating the clearance.
 */
export async function getClearanceTemplate(
  type: string
): Promise<ClearanceRoleLine[]> {
  const campus = await requireRegistrarCampus();
  try {
    const template = await listClearanceTypeTemplateDirect(campus, type);
    return (template || []).map((row) => ({
      officeKey: row.officeKey,
      title: row.title,
    }));
  } catch (error) {
    logServerError("registrar.clearances.template", error);
    throw error;
  }
}

export async function listSavedClearanceTemplates(
  clearanceType?: string
): Promise<Array<{ id: number; name: string; clearanceType: string; createdAt: string; updatedAt: string }>> {
  const campus = await requireRegistrarCampus();
  try {
    const templates = await listSavedClearanceTemplatesDirect(campus, clearanceType);
    return templates.map((t) => ({
      id: t.id,
      name: t.name,
      clearanceType: t.clearanceType,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    }));
  } catch (error) {
    logServerError("registrar.clearances.savedTemplates.list", error);
    throw error;
  }
}

export async function getSavedTemplate(
  templateId: number
): Promise<{ template: { id: number; name: string; clearanceType: string }; roles: ClearanceRoleLine[] }> {
  const campus = await requireRegistrarCampus();
  try {
    const result = await getSavedTemplateDirect(templateId);
    return {
      template: {
        id: result.template.id,
        name: result.template.name,
        clearanceType: result.template.clearanceType,
      },
      roles: result.roles,
    };
  } catch (error) {
    logServerError("registrar.clearances.savedTemplates.get", error);
    throw error;
  }
}

export async function saveClearanceTemplate(
  name: string,
  clearanceType: string,
  roles: ClearanceRoleLine[]
): Promise<{ templateId: number }> {
  const campus = await requireRegistrarCampus();
  const session = await getSession();
  if (!session) {
    throw new Error("Not authenticated");
  }

  try {
    const templateId = await saveClearanceTemplateDirect(campus, name, clearanceType, roles, session.uid);
    return { templateId };
  } catch (error) {
    logServerError("registrar.clearances.savedTemplates.save", error);
    throw error;
  }
}

export async function deleteSavedTemplate(
  templateId: number
): Promise<void> {
  const campus = await requireRegistrarCampus();
  try {
    await deleteSavedTemplateDirect(templateId);
  } catch (error) {
    logServerError("registrar.clearances.savedTemplates.delete", error);
    throw error;
  }
}

export async function getClearanceById(clearanceId: number): Promise<ClearanceCycle | null> {
  const campusName = await requireRegistrarCampus();
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Failed to create admin client");
  }

  try {
    // Get campus_id from campus name
    const { data: campusData } = await supabase
      .from("campuses")
      .select("id")
      .eq("name", campusName)
      .single();

    if (!campusData) {
      throw new Error(`Campus not found: ${campusName}`);
    }

    const campusId = campusData.id;

    const { data: clearance, error } = await supabase
      .from("clearances")
      .select("*")
      .eq("clearance_id", clearanceId)
      .eq("campus_id", campusId)
      .single();

    if (error) throw error;
    if (!clearance) return null;

    console.log("Clearance data:", clearance);

    // Fetch the actual offices assigned to this clearance
    const { data: clearanceOffices, error: officesError } = await supabase
      .from("clearance_offices")
      .select("*")
      .eq("clearance_id", clearanceId)
      .order("sort_order", { ascending: true });

    if (officesError) throw officesError;

    console.log("Clearance offices:", clearanceOffices);

    // Map database column names to TypeScript interface
    // For dean roles, collapse multiple college deans back to a single "dean" role
    const roleMap = new Map<string, any>();
    
    clearanceOffices?.forEach((office: any) => {
      if (office.office_key === "dean") {
        // For dean roles, only keep one entry (collapse multiple college deans)
        if (!roleMap.has("dean")) {
          roleMap.set("dean", {
            officeKey: office.office_key,
            title: office.office_name,
            headName: "", // Empty headName since it will be auto-assigned
            designationId: office.designation_id,
            sortOrder: office.sort_order || 0,
          });
        }
      } else {
        // For non-dean roles, keep as-is
        roleMap.set(office.office_key + "_" + office.sort_order, {
          officeKey: office.office_key,
          title: office.office_name,
          headName: office.head_name || "",
          designationId: office.designation_id,
          sortOrder: office.sort_order || 0,
        });
      }
    });

    const mappedRoles = Array.from(roleMap.values()).sort((a, b) => a.sortOrder - b.sortOrder);

    console.log("Mapped roles:", mappedRoles);

    return {
      id: clearance.clearance_id,
      schoolYear: clearance.school_year,
      semester: clearance.semester,
      campus: campusName, // Use the campus name from the session
      status: clearance.status || "Active",
      students: clearance.students || 0,
      cleared: clearance.cleared || 0,
      clearanceType: clearance.clearance_type as ClearanceType,
      roles: mappedRoles,
    } as ClearanceCycle;
  } catch (err) {
    logServerError("getClearanceById", err);
    throw err;
  }
}

export async function createClearanceCycle(
  data: CreateClearanceInput
): Promise<{ clearance: ClearanceCycle; warning?: string }> {
  const campus = await requireRegistrarCampus();
  
  let validated;
  try {
    validated = CreateClearanceSchema.parse({
      ...data,
      campus,
    });
  } catch (error) {
    if (error instanceof Error && 'issues' in error) {
      const zodError = error as { issues: Array<{ path: string[]; message: string }> };
      const firstError = zodError.issues[0];
      const fieldName = firstError.path[0] || 'field';
      throw new Error(`${fieldName.charAt(0).toUpperCase() + fieldName.slice(1)}: ${firstError.message}`);
    }
    throw error;
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  try {
    const campusId = await getCampusId(campus);

    // Check for duplicate clearance period (same type)
    const { data: existing } = await supabase
      .from("clearances")
      .select("clearance_id")
      .eq("campus_id", campusId)
      .eq("school_year", validated.schoolYear)
      .eq("semester", validated.semester)
      .eq("clearance_type", validated.clearanceType)
      .maybeSingle();

    if (existing) {
      throw new Error(
        `A ${validated.clearanceType.replace('_', ' ').toUpperCase()} clearance for this school year and semester already exists.`
      );
    }


    // Resolve the imported roster for this period BEFORE any writes, so a missing
    // roster fails fast without leaving a half-created clearance behind.
    // If rosterSchoolYear/rosterSemester are provided, use those for loading students
    // Otherwise use the manual school year/semester values
    const rosterYear = validated.rosterSchoolYear || validated.schoolYear;
    const rosterSem = validated.rosterSemester || validated.semester;
    
    const students = await getRosterStudentsForPeriod(
      campus,
      campusId,
      rosterYear,
      rosterSem
    );

    // Filter students by year level based on clearance type
    let filteredStudents = students;
    if (validated.clearanceType === 'graduating') {
      filteredStudents = students.filter((s: any) => s.year_level === '4th Year');
    }

    // Deactivate other active clearances of the same type
    await supabase
      .from("clearances")
      .update({ status: "closed" })
      .eq("campus_id", campusId)
      .eq("status", "open")
      .eq("clearance_type", validated.clearanceType);

    // Create the clearance
    const { data: clearance, error: clearanceError } = await supabase
      .from("clearances")
      .insert({
        campus_id: campusId,
        school_year: validated.schoolYear,
        semester: validated.semester,
        clearance_type: validated.clearanceType,
        status: "open",
      })
      .select()
      .single();

    if (clearanceError || !clearance) {
      throw new Error(`Failed to create clearance: ${clearanceError?.message}`);
    }

    // Opportunistically link each role to an active office account by office_key.
    // Roles without an account are still created — they stay pending until linked.
    // Fetch users with role='office' OR designation='head'/'director'
    const [activeStaffResult, designationsResult] = await Promise.all([
      supabase
        .from("users")
        .select("ismis_id, office, designation_id, role")
        .eq("campus_id", campusId)
        .eq("is_active", true),
      supabase
        .from("designations")
        .select("designation_id, designation_key")
        .eq("is_active", true),
    ]);

    if (activeStaffResult.error) {
      throw new Error(`Failed to fetch users: ${activeStaffResult.error.message}`);
    }

    if (designationsResult.error) {
      throw new Error(`Failed to fetch designations: ${designationsResult.error.message}`);
    }

    const activeStaff = activeStaffResult.data ?? [];
    const designations = designationsResult.data ?? [];

    // Create a map of designation_id to designation_key
    const designationMap = new Map(
      designations.map((d) => [d.designation_id, d.designation_key])
    );

    // Filter users to only include those with role='office' OR designation='head'/'director'
    const filteredStaff = activeStaff.filter((u) => {
      if (!u.office) return false;
      const designationKey = u.designation_id ? designationMap.get(u.designation_id) : null;
      return u.role === 'office' || designationKey === 'head' || designationKey === 'director';
    });

    const staffByOfficeKey = new Map(
      filteredStaff.map((s) => [s.office, s.ismis_id])
    );

    console.log('Filtered staff:', filteredStaff.map(s => ({ office: s.office, ismis_id: s.ismis_id })));
    console.log('Role officeKeys:', validated.roles.map(r => r.officeKey));

    // Fetch all colleges for this campus to map college_key to college_id
    const { data: collegesData } = await supabase
      .from("colleges")
      .select("id, college_key, title")
      .eq("campus_id", campusId);

    const collegeKeyToIdMap = new Map(
      (collegesData ?? []).map((c: any) => [c.college_key, c.id])
    );

    // Fetch all deans for this campus
    const { data: deansData } = await supabase
      .from("users")
      .select("ismis_id, first_name, last_name, college_id, colleges (college_key, title)")
      .eq("campus_id", campusId)
      .eq("office", "dean")
      .eq("is_active", true);

    // Expand dean roles - if there's a dean role, create one role per college dean
    let expandedRoles: typeof validated.roles = [];

    for (const role of validated.roles) {
      if (role.officeKey === "dean") {
        // Create a separate role for each college dean
        for (const dean of deansData ?? []) {
          if (dean.college_id && dean.colleges) {
            expandedRoles.push({
              ...role,
              headName: `${dean.last_name}, ${dean.first_name}`,
            });
          }
        }
      } else {
        expandedRoles.push(role);
      }
    }

    const officeInserts = expandedRoles.map((role, index) => {
      const staffId = staffByOfficeKey.get(role.officeKey) ?? null;
      
      // For dean roles, get college_id from the dean's record
      let collegeId = null;
      if (role.officeKey === "dean" && role.headName) {
        // Find the dean by name and get their college_id
        const dean = deansData?.find((d: any) => 
          `${d.last_name}, ${d.first_name}` === role.headName
        );
        if (dean) {
          collegeId = dean.college_id;
        }
      }
      
      return {
        clearance_id: clearance.clearance_id,
        staff_ismis_id: staffId && staffId > 0 ? staffId : null,
        office_key: role.officeKey,
        office_name: role.title,
        head_name: role.headName?.trim() || null,
        designation_id: role.designationId || null,
        sort_order: index,
        college_id: collegeId,
      };
    });

    const { error: officesError, data: createdOffices } = await supabase
      .from("clearance_offices")
      .insert(officeInserts)
      .select();

    if (officesError) {
      throw new Error(`Failed to create office slots: ${officesError.message}`);
    }

    // Create student clearance records
    const studentClearanceInserts = filteredStudents.map((student) => ({
      school_id: student.school_id,
      clearance_id: clearance.clearance_id,
      overall_status: "pending",
    }));

    const { data: studentClearances, error: studentClearancesError } = await supabase
      .from("student_clearances")
      .insert(studentClearanceInserts)
      .select("student_clearance_id, school_id");

    if (studentClearancesError) {
      throw new Error(`Failed to create student clearances: ${studentClearancesError.message}`);
    }

    // Get the created office slots
    const { data: clearanceOffices, error: fetchOfficesError } = await supabase
      .from("clearance_offices")
      .select("office_id")
      .eq("clearance_id", clearance.clearance_id);

    if (fetchOfficesError || !clearanceOffices) {
      throw new Error(`Failed to fetch office slots: ${fetchOfficesError?.message}`);
    }

    // Create student clearance status records for each student-office combination
    // For dean roles, only assign students whose course matches the dean's college
    const statusInserts: Array<{
      student_clearance_id: number;
      office_id: number;
      status: string;
    }> = [];

    // Fetch student college information for dean assignment
    const studentSchoolIds = filteredStudents.map((s: any) => s.school_id);
    const { data: studentsData, error: studentsDataError } = await supabase
      .from("students")
      .select("school_id, college")
      .in("school_id", studentSchoolIds);

    if (studentsDataError) {
      throw new Error(`Failed to fetch student college data: ${studentsDataError.message}`);
    }

    const studentCollegeMap = new Map(
      (studentsData ?? []).map((s: any) => [s.school_id, s.college])
    );

    // Fetch clearance offices with college_id information
    const { data: clearanceOfficesWithCollege, error: officesWithCollegeError } = await supabase
      .from("clearance_offices")
      .select("office_id, office_key, college_id")
      .eq("clearance_id", clearance.clearance_id);

    if (officesWithCollegeError) {
      throw new Error(`Failed to fetch clearance offices: ${officesWithCollegeError.message}`);
    }

    // Fetch colleges to get college_key for each college_id
    const { data: allColleges, error: collegesError } = await supabase
      .from("colleges")
      .select("id, college_key");

    if (collegesError) {
      throw new Error(`Failed to fetch colleges: ${collegesError.message}`);
    }

    const collegeIdToKeyMap = new Map(
      (allColleges ?? []).map((c: any) => [c.id, c.college_key])
    );

    for (const studentClearance of studentClearances ?? []) {
      const studentSchoolId = studentClearance.school_id;
      const studentCollege = studentCollegeMap.get(studentSchoolId) || "";

      for (const office of clearanceOfficesWithCollege ?? []) {
        // For dean roles, only assign if student's college matches the dean's college
        if (office.office_key === "dean" && office.college_id) {
          const deanCollegeKey = collegeIdToKeyMap.get(office.college_id);
          if (studentCollege.toLowerCase() === deanCollegeKey?.toLowerCase()) {
            statusInserts.push({
              student_clearance_id: studentClearance.student_clearance_id,
              office_id: office.office_id,
              status: "pending",
            });
          }
        } else {
          // For non-dean roles, assign all students
          statusInserts.push({
            student_clearance_id: studentClearance.student_clearance_id,
            office_id: office.office_id,
            status: "pending",
          });
        }
      }
    }

    if (statusInserts.length > 0) {
      const { error: statusesError } = await supabase
        .from("student_clearance_statuses")
        .insert(statusInserts);

      if (statusesError) {
        throw new Error(`Failed to create clearance statuses: ${statusesError.message}`);
      }
    }

    revalidateClearancePaths();

    return {
      clearance: {
        id: Number(clearance.clearance_id),
        schoolYear: clearance.school_year,
        semester: clearance.semester,
        campus,
        status: clearance.status === "open" ? "Active" : "Inactive",
        students: students.length,
        cleared: 0,
        clearanceType: clearance.clearance_type as ClearanceType,
      },
    };
  } catch (error) {
    logServerError("registrar.clearances.create", error);
    throw error;
  }
}

export async function updateClearanceCycle(
  data: UpdateClearanceInput
): Promise<ClearanceCycle> {
  const campus = await requireRegistrarCampus();
  
  let validated;
  try {
    validated = UpdateClearanceSchema.parse({
      ...data,
      campus,
    });
  } catch (error) {
    if (error instanceof Error && 'issues' in error) {
      const zodError = error as { issues: Array<{ path: string[]; message: string }> };
      const firstError = zodError.issues[0];
      const fieldName = firstError.path[0] || 'field';
      throw new Error(`${fieldName.charAt(0).toUpperCase() + fieldName.slice(1)}: ${firstError.message}`);
    }
    throw error;
  }

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  try {
    const campusId = await getCampusId(campus);

    // Check for duplicate clearance period (same type, excluding current)
    const { data: existing } = await supabase
      .from("clearances")
      .select("clearance_id")
      .eq("campus_id", campusId)
      .eq("school_year", validated.schoolYear)
      .eq("semester", validated.semester)
      .eq("clearance_type", validated.clearanceType)
      .neq("clearance_id", validated.id)
      .maybeSingle();

    if (existing) {
      throw new Error(
        `A ${validated.clearanceType.replace('_', ' ').toUpperCase()} clearance for this school year and semester already exists.`
      );
    }

    const { data: clearance, error } = await supabase
      .from("clearances")
      .update({
        school_year: validated.schoolYear,
        semester: validated.semester,
        clearance_type: validated.clearanceType,
      })
      .eq("clearance_id", validated.id)
      .eq("campus_id", campusId)
      .select()
      .single();

    if (error || !clearance) {
      throw new Error(`Failed to update clearance: ${error?.message}`);
    }

    // If roster period is provided, update the students in the clearance
    if (validated.rosterSchoolYear && validated.rosterSemester) {
      const rosterYear = validated.rosterSchoolYear;
      const rosterSem = validated.rosterSemester;

      // Fetch students from the new roster period
      const students = await getRosterStudentsForPeriod(
        campus,
        campusId,
        rosterYear,
        rosterSem
      );

      // Filter students by year level based on clearance type
      let filteredStudents = students;
      if (validated.clearanceType === 'graduating') {
        filteredStudents = students.filter((s: any) => s.year_level === '4th Year');
      }

      // Delete existing student clearances for this clearance
      const { error: deleteStudentClearancesError } = await supabase
        .from("student_clearances")
        .delete()
        .eq("clearance_id", validated.id);

      if (deleteStudentClearancesError) {
        throw new Error(`Failed to delete existing student clearances: ${deleteStudentClearancesError.message}`);
      }

      // Create new student clearance records
      const studentClearanceInserts = filteredStudents.map((student) => ({
        school_id: student.school_id,
        clearance_id: validated.id,
        overall_status: "pending",
      }));

      const { data: studentClearances, error: studentClearancesError } = await supabase
        .from("student_clearances")
        .insert(studentClearanceInserts)
        .select("student_clearance_id, school_id");

      if (studentClearancesError) {
        throw new Error(`Failed to create student clearances: ${studentClearancesError.message}`);
      }

      // Get the office slots for this clearance
      const { data: clearanceOffices, error: fetchOfficesError } = await supabase
        .from("clearance_offices")
        .select("office_id")
        .eq("clearance_id", validated.id);

      if (fetchOfficesError || !clearanceOffices) {
        throw new Error(`Failed to fetch office slots: ${fetchOfficesError?.message}`);
      }

      // Create student clearance status records for each student-office combination
      const statusInserts: Array<{
        student_clearance_id: number;
        office_id: number;
        status: string;
      }> = [];

      // Fetch student college information for dean assignment
      const studentSchoolIds = filteredStudents.map((s: any) => s.school_id);
      const { data: studentsData, error: studentsDataError } = await supabase
        .from("students")
        .select("school_id, college")
        .in("school_id", studentSchoolIds);

      if (studentsDataError) {
        throw new Error(`Failed to fetch student college data: ${studentsDataError.message}`);
      }

      const studentCollegeMap = new Map(
        (studentsData ?? []).map((s: any) => [s.school_id, s.college])
      );

      // Fetch clearance offices with college_id information
      const { data: clearanceOfficesWithCollege, error: officesWithCollegeError } = await supabase
        .from("clearance_offices")
        .select("office_id, office_key, college_id")
        .eq("clearance_id", validated.id);

      if (officesWithCollegeError) {
        throw new Error(`Failed to fetch clearance offices: ${officesWithCollegeError.message}`);
      }

      // Fetch colleges to get college_key for each college_id
      const { data: allColleges, error: collegesError } = await supabase
        .from("colleges")
        .select("id, college_key");

      if (collegesError) {
        throw new Error(`Failed to fetch colleges: ${collegesError.message}`);
      }

      const collegeIdToKeyMap = new Map(
        (allColleges ?? []).map((c: any) => [c.id, c.college_key])
      );

      for (const studentClearance of studentClearances ?? []) {
        const studentSchoolId = studentClearance.school_id;
        const studentCollege = studentCollegeMap.get(studentSchoolId) || "";

        for (const office of clearanceOfficesWithCollege ?? []) {
          // For dean roles, only assign if student's college matches the dean's college
          if (office.office_key === "dean" && office.college_id) {
            const deanCollegeKey = collegeIdToKeyMap.get(office.college_id);
            if (studentCollege.toLowerCase() === deanCollegeKey?.toLowerCase()) {
              statusInserts.push({
                student_clearance_id: studentClearance.student_clearance_id,
                office_id: office.office_id,
                status: "pending",
              });
            }
          } else {
            // For non-dean roles, assign all students
            statusInserts.push({
              student_clearance_id: studentClearance.student_clearance_id,
              office_id: office.office_id,
              status: "pending",
            });
          }
        }
      }

      if (statusInserts.length > 0) {
        const { error: statusesError } = await supabase
          .from("student_clearance_statuses")
          .insert(statusInserts);

        if (statusesError) {
          throw new Error(`Failed to create clearance statuses: ${statusesError.message}`);
        }
      }
    }

    // Update roles if provided
    if (validated.roles) {
      // Fetch users with role='office' OR designation='head'/'director'
      const [activeStaffResult, designationsResult] = await Promise.all([
        supabase
          .from("users")
          .select("ismis_id, office, designation_id, role")
          .eq("campus_id", campusId)
          .eq("is_active", true),
        supabase
          .from("designations")
          .select("designation_id, designation_key")
          .eq("is_active", true),
      ]);

      if (activeStaffResult.error) {
        throw new Error(`Failed to fetch users: ${activeStaffResult.error.message}`);
      }

      if (designationsResult.error) {
        throw new Error(`Failed to fetch designations: ${designationsResult.error.message}`);
      }

      const activeStaff = activeStaffResult.data ?? [];
      const designations = designationsResult.data ?? [];

      // Create a map of designation_id to designation_key
      const designationMap = new Map(
        designations.map((d) => [d.designation_id, d.designation_key])
      );

      // Filter users to only include those with role='office' OR designation='head'/'director'
      const filteredStaff = activeStaff.filter((u) => {
        if (!u.office) return false;
        const designationKey = u.designation_id ? designationMap.get(u.designation_id) : null;
        return u.role === 'office' || designationKey === 'head' || designationKey === 'director';
      });

      const staffByOfficeKey = new Map(
        filteredStaff.map((s) => [s.office, s.ismis_id])
      );

      // Fetch all colleges for this campus to map college_key to college_id
      const { data: collegesData } = await supabase
        .from("colleges")
        .select("id, college_key, title")
        .eq("campus_id", campusId);

      const collegeKeyToIdMap = new Map(
        (collegesData ?? []).map((c: any) => [c.college_key, c.id])
      );

      // Fetch all deans for this campus
      const { data: deansData } = await supabase
        .from("users")
        .select("ismis_id, first_name, last_name, college_id, colleges (college_key, title)")
        .eq("campus_id", campusId)
        .eq("office", "dean")
        .eq("is_active", true);

      // Delete existing clearance offices for this clearance
      const { error: deleteError } = await supabase
        .from("clearance_offices")
        .delete()
        .eq("clearance_id", validated.id);

      if (deleteError) {
        throw new Error(`Failed to delete existing offices: ${deleteError.message}`);
      }

      // Expand dean roles - if there's a dean role, create one role per college dean
      let expandedRoles: typeof validated.roles = [];

      for (const role of validated.roles) {
        if (role.officeKey === "dean") {
          // Create a separate role for each college dean
          for (const dean of deansData ?? []) {
            if (dean.college_id && dean.colleges) {
              expandedRoles.push({
                ...role,
                headName: `${dean.last_name}, ${dean.first_name}`,
              });
            }
          }
        } else {
          expandedRoles.push(role);
        }
      }

      // Insert new office slots
      const officeInserts = expandedRoles.map((role, index) => {
        const staffId = staffByOfficeKey.get(role.officeKey) ?? null;
        
        // For dean roles, get college_id from the dean's record
        let collegeId = null;
        if (role.officeKey === "dean" && role.headName) {
          // Find the dean by name and get their college_id
          const dean = deansData?.find((d: any) => 
            `${d.last_name}, ${d.first_name}` === role.headName
          );
          if (dean) {
            collegeId = dean.college_id;
          }
        }
        
        return {
          clearance_id: validated.id,
          staff_ismis_id: staffId && staffId > 0 ? staffId : null,
          office_key: role.officeKey,
          office_name: role.title,
          head_name: role.headName?.trim() || null,
          designation_id: role.designationId || null,
          sort_order: index,
          college_id: collegeId,
        };
      });

      const { error: officesError, data: createdOffices } = await supabase
        .from("clearance_offices")
        .insert(officeInserts)
        .select();

      if (officesError) {
        throw new Error(`Failed to update office slots: ${officesError.message}`);
      }

      // Get all student clearances for this clearance
      const { data: studentClearances, error: scError } = await supabase
        .from("student_clearances")
        .select("student_clearance_id, school_id")
        .eq("clearance_id", validated.id);

      if (scError) {
        throw new Error(`Failed to fetch student clearances: ${scError.message}`);
      }

      // Get the new office slot IDs
      const { data: newOfficeSlots, error: slotsError } = await supabase
        .from("clearance_offices")
        .select("office_id")
        .eq("clearance_id", validated.id);

      if (slotsError) {
        throw new Error(`Failed to fetch office slots: ${slotsError.message}`);
      }

      // Delete existing student clearance statuses for this clearance
      const { error: deleteStatusError } = await supabase
        .from("student_clearance_statuses")
        .delete()
        .in("student_clearance_id", (studentClearances ?? []).map((sc) => sc.student_clearance_id));

      if (deleteStatusError) {
        throw new Error(`Failed to delete existing statuses: ${deleteStatusError.message}`);
      }

      // Create new student clearance statuses for each student-office combination
      // For dean roles, only assign students whose course matches the dean's college
      const statusInserts: Array<{
        student_clearance_id: number;
        office_id: number;
        status: string;
      }> = [];

      // Fetch student college information for dean assignment
      const studentSchoolIds = (studentClearances ?? []).map((sc: any) => {
        return sc.school_id;
      });

      const { data: studentsData, error: studentsDataError } = await supabase
        .from("students")
        .select("school_id, college")
        .in("school_id", studentSchoolIds);

      if (studentsDataError) {
        throw new Error(`Failed to fetch student college data: ${studentsDataError.message}`);
      }

      const studentCollegeMap = new Map(
        (studentsData ?? []).map((s: any) => [s.school_id, s.college])
      );

      // Fetch clearance offices with college_id information
      const { data: clearanceOfficesWithCollege, error: officesWithCollegeError } = await supabase
        .from("clearance_offices")
        .select("office_id, office_key, college_id")
        .eq("clearance_id", validated.id);

      if (officesWithCollegeError) {
        throw new Error(`Failed to fetch clearance offices: ${officesWithCollegeError.message}`);
      }

      // Fetch colleges to get college_key for each college_id
      const { data: allColleges, error: collegesError } = await supabase
        .from("colleges")
        .select("id, college_key");

      if (collegesError) {
        throw new Error(`Failed to fetch colleges: ${collegesError.message}`);
      }

      const collegeIdToKeyMap = new Map(
        (allColleges ?? []).map((c: any) => [c.id, c.college_key])
      );

      for (const studentClearance of studentClearances ?? []) {
        const studentSchoolId = studentClearance.school_id;
        const studentCollege = studentCollegeMap.get(studentSchoolId) || "";

        for (const office of clearanceOfficesWithCollege ?? []) {
          // For dean roles, only assign if student's college matches the dean's college
          if (office.office_key === "dean" && office.college_id) {
            const deanCollegeKey = collegeIdToKeyMap.get(office.college_id);
            if (studentCollege.toLowerCase() === deanCollegeKey?.toLowerCase()) {
              statusInserts.push({
                student_clearance_id: studentClearance.student_clearance_id,
                office_id: office.office_id,
                status: "pending",
              });
            }
          } else {
            // For non-dean roles, assign all students
            statusInserts.push({
              student_clearance_id: studentClearance.student_clearance_id,
              office_id: office.office_id,
              status: "pending",
            });
          }
        }
      }

      if (statusInserts.length > 0) {
        const { error: statusesError } = await supabase
          .from("student_clearance_statuses")
          .insert(statusInserts);

        if (statusesError) {
          throw new Error(`Failed to create clearance statuses: ${statusesError.message}`);
        }
      }
    }

    revalidateClearancePaths();

    return {
      id: Number(clearance.clearance_id),
      schoolYear: clearance.school_year,
      semester: clearance.semester,
      campus,
      status: clearance.status === "open" ? "Active" : "Inactive",
      students: 0,
      cleared: 0,
      clearanceType: clearance.clearance_type as ClearanceType,
    };
  } catch (error) {
    logServerError("registrar.clearances.update", error);
    throw error;
  }
}

export async function setClearanceCycleStatus(
  clearanceId: number,
  active: boolean
): Promise<ClearanceCycle> {
  const campus = await requireRegistrarCampus();
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  try {
    const campusId = await getCampusId(campus);

    // Get the clearance details of the clearance being activated
    const { data: targetClearance } = await supabase
      .from("clearances")
      .select("clearance_type, school_year, semester")
      .eq("clearance_id", clearanceId)
      .eq("campus_id", campusId)
      .single();

    if (!targetClearance) {
      throw new Error("Clearance not found");
    }

    if (active) {
      // Deactivate ALL other active clearances (not in the same school year and semester)
      await supabase
        .from("clearances")
        .update({ status: "closed" })
        .eq("campus_id", campusId)
        .eq("status", "open")
        .or(`school_year.neq.${targetClearance.school_year},semester.neq.${targetClearance.semester}`);

      // Activate all clearances with the same school year and semester
      await supabase
        .from("clearances")
        .update({ status: "open" })
        .eq("campus_id", campusId)
        .eq("school_year", targetClearance.school_year)
        .eq("semester", targetClearance.semester);
    } else {
      // Deactivate all clearances with the same school year and semester
      await supabase
        .from("clearances")
        .update({ status: "closed" })
        .eq("campus_id", campusId)
        .eq("school_year", targetClearance.school_year)
        .eq("semester", targetClearance.semester);
    }

    const { data: clearance, error } = await supabase
      .from("clearances")
      .update({ status: active ? "open" : "closed" })
      .eq("clearance_id", clearanceId)
      .eq("campus_id", campusId)
      .select()
      .single();

    if (error || !clearance) {
      throw new Error(`Failed to update clearance status: ${error?.message}`);
    }

    // If closing the clearance, clear all sub-user and executive board assignments
    // for ALL clearances in the same school year and semester
    if (!active) {
      // Get all clearances with the same school year and semester
      const { data: allClearances } = await supabase
        .from("clearances")
        .select("clearance_id")
        .eq("campus_id", campusId)
        .eq("school_year", targetClearance.school_year)
        .eq("semester", targetClearance.semester);

      if (allClearances && allClearances.length > 0) {
        const clearanceIds = allClearances.map(c => c.clearance_id);

        // Get all student clearances for all these clearances
        const { data: studentClearances } = await supabase
          .from("student_clearances")
          .select("student_clearance_id")
          .in("clearance_id", clearanceIds);

        if (studentClearances && studentClearances.length > 0) {
          const studentClearanceIds = studentClearances.map(sc => sc.student_clearance_id);

          // Get all student clearance statuses for these student clearances
          const { data: studentStatuses } = await supabase
            .from("student_clearance_statuses")
            .select("id")
            .in("student_clearance_id", studentClearanceIds);

          if (studentStatuses && studentStatuses.length > 0) {
            const statusIds = studentStatuses.map(s => s.id);

            // Clear sub-user assignments
            await supabase
              .from("student_clearance_statuses")
              .update({
                assigned_sub_user_id: null,
                sub_user_approved_at: null,
                sub_user_approved_by: null,
                sub_user_approval_remarks: null,
              })
              .in("id", statusIds);

            // Clear executive board assignments
            await supabase
              .from("student_clearance_statuses")
              .update({
                executive_board_assigned_at: null,
                executive_board_approved_at: null,
                executive_board_approval_remarks: null,
              })
              .in("id", statusIds);

            // Clear student government sub-user assignments
            console.log("Deleting student_sub_user_assignments for statusIds:", statusIds);
            const { error: deleteError } = await supabase
              .from("student_sub_user_assignments")
              .delete()
              .in("student_clearance_status_id", statusIds);
            
            if (deleteError) {
              console.error("Error deleting student_sub_user_assignments:", deleteError);
            } else {
              console.log("Successfully deleted student_sub_user_assignments");
            }
          }
        }
      }
    }

    revalidateClearancePaths();

    return {
      id: Number(clearance.clearance_id),
      schoolYear: clearance.school_year,
      semester: clearance.semester,
      campus,
      status: clearance.status === "open" ? "Active" : "Inactive",
      students: 0,
      cleared: 0,
    };
  } catch (error) {
    logServerError("registrar.clearances.status", error);
    throw error;
  }
}

export async function deactivateAllClearances(): Promise<void> {
  const campus = await requireRegistrarCampus();
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  try {
    const campusId = await getCampusId(campus);

    // Get all open clearances before deactivating
    const { data: openClearances } = await supabase
      .from("clearances")
      .select("clearance_id")
      .eq("campus_id", campusId)
      .eq("status", "open");

    // Deactivate ALL clearances for this campus
    const { error } = await supabase
      .from("clearances")
      .update({ status: "closed" })
      .eq("campus_id", campusId)
      .eq("status", "open");

    if (error) {
      throw new Error(`Failed to deactivate all clearances: ${error.message}`);
    }

    // Clear all sub-user and executive board assignments for the deactivated clearances
    if (openClearances && openClearances.length > 0) {
      const clearanceIds = openClearances.map(c => c.clearance_id);

      // Get all student clearances for these clearances
      const { data: studentClearances } = await supabase
        .from("student_clearances")
        .select("student_clearance_id")
        .in("clearance_id", clearanceIds);

      if (studentClearances && studentClearances.length > 0) {
        const studentClearanceIds = studentClearances.map(sc => sc.student_clearance_id);

        // Get all student clearance statuses for these student clearances
        const { data: studentStatuses } = await supabase
          .from("student_clearance_statuses")
          .select("id")
          .in("student_clearance_id", studentClearanceIds);

        if (studentStatuses && studentStatuses.length > 0) {
          const statusIds = studentStatuses.map(s => s.id);

          // Clear sub-user assignments
          await supabase
            .from("student_clearance_statuses")
            .update({
              assigned_sub_user_id: null,
              sub_user_approved_at: null,
              sub_user_approved_by: null,
              sub_user_approval_remarks: null,
            })
            .in("id", statusIds);

          // Clear executive board assignments
          await supabase
            .from("student_clearance_statuses")
            .update({
              executive_board_assigned_at: null,
              executive_board_approved_at: null,
              executive_board_approval_remarks: null,
            })
            .in("id", statusIds);

          // Clear student government sub-user assignments
          await supabase
            .from("student_sub_user_assignments")
            .delete()
            .in("student_clearance_status_id", statusIds);
        }
      }
    }

    revalidateClearancePaths();
  } catch (error) {
    logServerError("registrar.clearances.deactivateAll", error);
    throw error;
  }
}

export async function listClearanceStudents(
  clearanceId: number
): Promise<MonitoringStudent[]> {
  const campus = await requireRegistrarCampus();
  try {
    return await listClearanceStudentsDirect(clearanceId, campus);
  } catch (error) {
    logServerError("registrar.clearances.students", error);
    throw error;
  }
}

export async function deleteClearanceCycle(clearanceId: number): Promise<void> {
  const campus = await requireRegistrarCampus();
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error("Supabase admin client is not configured.");
  }

  try {
    const campusId = await getCampusId(campus);

    const { error } = await supabase
      .from("clearances")
      .delete()
      .eq("clearance_id", clearanceId)
      .eq("campus_id", campusId);

    if (error) {
      throw new Error(`Failed to delete clearance: ${error.message}`);
    }

    revalidateClearancePaths();
  } catch (error) {
    logServerError("registrar.clearances.delete", error);
    throw error;
  }
}

export async function getUsersByOfficeAndDesignation(
  office: string,
  designationId: number
): Promise<Array<{ userId: string; firstName: string; lastName: string; email: string }>> {
  const campus = await requireRegistrarCampus();
  try {
    const users = await listUsersByOfficeAndDesignationDirect(office, designationId);
    return users.map((u) => ({
      userId: u.user_id,
      firstName: u.first_name,
      lastName: u.last_name,
      email: u.email,
    }));
  } catch (error) {
    logServerError("registrar.clearances.getUsersByOfficeAndDesignation", error);
    throw error;
  }
}

export async function getCollegeDeanAssignments(): Promise<Array<{
  collegeId: number;
  collegeKey: string;
  collegeTitle: string;
  deanIsmisId: number;
  deanUserId: string;
  deanFirstName: string;
  deanLastName: string;
  deanEmail: string;
}>> {
  const campus = await requireRegistrarCampus();
  try {
    return await listCollegeDeanAssignmentsDirect(campus);
  } catch (error) {
    logServerError("registrar.clearances.getCollegeDeanAssignments", error);
    throw error;
  }
}
