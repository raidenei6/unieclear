"use server";

import { revalidatePath } from "next/cache";
import { getSession, ROLES } from "@/lib/auth";
import { getOfficeSubUserSession } from "@/lib/actions/office-sub-user-auth";
import { CAMPUS_ID_BY_NAME } from "@/lib/constants";
import { logServerError } from "@/lib/logging";
import { z } from "zod";
import bcrypt from "bcrypt";
import { createOfficeSubUserMagicLink, buildOfficeSubUserMagicLinkUrl } from "@/lib/magic-link";
import { sendEmail, generateOfficeSubUserMagicLinkEmailHtml } from "@/lib/email";
import { createAdminClient } from "@/lib/supabase/admin";

const CreateOfficeSubUserSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  middleName: z.string().optional(),
  email: z.string().email("Invalid email format"),
  ismisId: z.string().min(1, "ISMIS ID is required"),
  password: z.string().min(8, "Password must be at least 8 characters").max(20, "Password must be at most 20 characters"),
  organizationId: z.number().optional(),
  positionId: z.number().optional(),
  isCountersigner: z.boolean().default(false),
});

const CreateOfficeSubUserAndAssignSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  middleName: z.string().optional(),
  email: z.string().email("Invalid email format"),
  ismisId: z.string().min(1, "ISMIS ID is required"),
  position: z.string().optional(), // position_key from positions table
  organizationId: z.string().optional(), // organization_id from organizations table
  isCountersigner: z.boolean().default(false),
  studentIds: z.array(z.number()),
  studentCourses: z.array(z.string()),
  officeKey: z.string(), // Added to determine if it's student government
  course: z.string().optional(), // For Governor position in Student Government
});

const UnassignSubUsersSchema = z.object({
  officeKey: z.string(),
  organizationId: z.string().optional(), // "all" or specific org ID
  studentIds: z.array(z.number()),
});

const BatchAssignSubUsersSchema = z.object({
  officeKey: z.string(),
  studentIds: z.array(z.number()),
  subUserId: z.number(),
});

const BatchUnassignSubUsersSchema = z.object({
  officeKey: z.string(),
  studentIds: z.array(z.number()),
});

export async function createOfficeSubUser(
  data: z.infer<typeof CreateOfficeSubUserSchema>
): Promise<{ message: string; subUserId?: number }> {
  const session = await getSession();
  
  if (!session || session.role !== ROLES.OFFICE) {
    throw new Error("Forbidden: Only office users can create sub-users");
  }

  const campusScope = session.campus;
  const officeScope = session.office;

  if (!campusScope || !officeScope) {
    throw new Error("Campus and office must be assigned");
  }

  try {
    const validated = CreateOfficeSubUserSchema.parse(data);

    const { createAdminClient } = await import("@/lib/supabase/admin");
    const supabase = createAdminClient();
    
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    const campusId = CAMPUS_ID_BY_NAME[campusScope];
    if (!campusId) {
      throw new Error(`Campus "${campusScope}" not found.`);
    }

    // Hash the password before storing
    const hashedPassword = await bcrypt.hash(validated.password, 10);

    // Insert into office_sub_users table
    const { data: insertedSubUser, error: insertError } = await supabase
      .from("office_sub_users")
      .insert({
        campus_id: campusId,
        office_key: officeScope,
        organization_id: validated.organizationId || null,
        first_name: validated.firstName,
        last_name: validated.lastName,
        middle_name: validated.middleName || null,
        email: validated.email,
        ismis_id: validated.ismisId,
        password: hashedPassword,
        position_id: validated.positionId || null,
        is_countersigner: validated.isCountersigner,
        created_by: session.uid || '',
      })
      .select("sub_user_id")
      .single();

    if (insertError || !insertedSubUser) {
      throw new Error(`Failed to create sub-user: ${insertError?.message}`);
    }

    revalidatePath("/office/users");
    revalidatePath("/office/dashboard");

    return { message: "Sub-user created successfully.", subUserId: insertedSubUser.sub_user_id };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("office.users.createSubUser", error);
    throw error;
  }
}

export async function createOfficeSubUserAndAssign(
  data: z.infer<typeof CreateOfficeSubUserAndAssignSchema>
): Promise<{ message: string }> {
  const session = await getSession();

  if (!session || session.role !== ROLES.OFFICE) {
    throw new Error("Forbidden: Only office users can create sub-users");
  }

  const campusScope = session.campus;
  const officeScope = session.office;

  if (!campusScope || !officeScope) {
    throw new Error("Campus and office must be assigned");
  }

  try {
    const validated = CreateOfficeSubUserAndAssignSchema.parse(data);

    const { createAdminClient } = await import("@/lib/supabase/admin");
    const supabase = createAdminClient();

    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    const campusId = CAMPUS_ID_BY_NAME[campusScope];
    if (!campusId) {
      throw new Error(`Campus "${campusScope}" not found.`);
    }

    // For all offices, lookup position_id from position_key and organization_id from organization_id
    let organizationId: number | null = null;
    let positionId: number | null = null;

    // Lookup position from positions table
    if (validated.position) {
      const { data: positionData } = await supabase
        .from("positions")
        .select("position_id")
        .eq("position_key", validated.position)
        .eq("campus_id", campusId)
        .eq("is_active", true)
        .single();

      if (positionData) {
        positionId = positionData.position_id;
      } else {
        throw new Error(`Position "${validated.position}" not found in positions table for this campus. Please add this position through the Position Management page in the admin panel.`);
      }
    }

    // Lookup organization from organizations table
    if (validated.organizationId) {
      const orgId = parseInt(validated.organizationId);
      if (!isNaN(orgId)) {
        const { data: organizationData } = await supabase
          .from("organizations")
          .select("organization_id")
          .eq("organization_id", orgId)
          .eq("campus_id", campusId)
          .eq("is_active", true)
          .single();

        if (organizationData) {
          organizationId = organizationData.organization_id;
        } else {
          throw new Error(`Organization ID "${validated.organizationId}" not found in organizations table for this campus.`);
        }
      }
    }

    const isStudentGovernment = officeScope?.toLowerCase()?.includes("student_government") || officeScope === "ssg";

    // Filter students by course for Governor position in Student Government
    let studentIdsToAssign = validated.studentIds;
    let studentCoursesToAssign = validated.studentCourses;

    if (isStudentGovernment && validated.position === "governor") {
      if (!validated.course) {
        throw new Error("Course is required when assigning a Governor position. Please select a course for the Governor.");
      }
      
      const selectedCourse = validated.course;
      
      // Filter students to only those matching the Governor's assigned course (case-insensitive)
      const filteredIndices = validated.studentCourses
        .map((course, index) => course.toLowerCase() === selectedCourse.toLowerCase() ? index : -1)
        .filter(index => index !== -1);
      
      console.log(`Governor course: ${selectedCourse}`);
      console.log(`Student courses: ${validated.studentCourses.join(', ')}`);
      console.log(`Filtered indices: ${filteredIndices.join(', ')}`);
      
      if (filteredIndices.length > 0) {
        studentIdsToAssign = filteredIndices.map(index => validated.studentIds[index]);
        studentCoursesToAssign = filteredIndices.map(index => validated.studentCourses[index]);
        console.log(`Assigning ${studentIdsToAssign.length} students to Governor`);
      } else {
        // No students match the course, don't assign anyone
        studentIdsToAssign = [];
        studentCoursesToAssign = [];
        console.log(`No students found with course ${selectedCourse}`);
      }
    } else if (isStudentGovernment) {
      // For other Student Government positions (President, etc.), assign all students
      // No filtering needed
      console.log(`Assigning all ${studentIdsToAssign.length} students to ${validated.position}`);
    }

    // Generate a default password for sub-user (magic link authentication doesn't need it)
    const defaultPassword = "BISU@2024";
    const hashedPassword = await bcrypt.hash(defaultPassword, 10);

    // Insert into office_sub_users table
    const { data: insertedSubUser, error: insertError } = await supabase
      .from("office_sub_users")
      .insert({
        campus_id: campusId,
        office_key: officeScope,
        organization_id: organizationId,
        first_name: validated.firstName,
        last_name: validated.lastName,
        middle_name: validated.middleName || null,
        email: validated.email,
        ismis_id: validated.ismisId,
        password: hashedPassword,
        position_id: positionId,
        is_countersigner: validated.isCountersigner,
        created_by: session.uid || '',
      })
      .select("sub_user_id")
      .single();

    if (insertError || !insertedSubUser) {
      throw new Error(`Failed to create sub-user: ${insertError?.message}`);
    }

    // Assign students to the new sub-user
    const { assignSubUserToStudent } = await import("./office-evaluation-actions");

    console.log("Assigning students to sub-user:", insertedSubUser.sub_user_id);
    console.log("Student IDs:", studentIdsToAssign);
    console.log("Student courses:", studentCoursesToAssign);
    console.log("Original student IDs:", validated.studentIds);
    console.log("Original student courses:", validated.studentCourses);
    console.log("Selected course:", validated.course);
    console.log("Position:", validated.position);
    console.log("Organization:", validated.organizationId);

    if (isStudentGovernment) {
      // For Student Government, assign all filtered students (already filtered by course for Governor)
      for (let i = 0; i < studentIdsToAssign.length; i++) {
        const studentId = studentIdsToAssign[i];
        console.log(`Assigning student ${studentId} to sub-user ${insertedSubUser.sub_user_id}`);
        await assignSubUserToStudent(studentId, insertedSubUser.sub_user_id);
      }
    } else {
      // For all other offices, assign all students to the sub-user
      for (let i = 0; i < validated.studentIds.length; i++) {
        const studentId = validated.studentIds[i];
        console.log(`Assigning student ${studentId} to sub-user ${insertedSubUser.sub_user_id}`);
        await assignSubUserToStudent(studentId, insertedSubUser.sub_user_id);
      }
    }

    revalidatePath("/office/users");
    revalidatePath("/office/dashboard");

    return { message: "Sub-user created and students assigned successfully." };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("office.users.createSubUserAndAssign", error);
    throw error;
  }
}

export async function unassignSubUsers(
  data: z.infer<typeof UnassignSubUsersSchema>
): Promise<{ message: string }> {
  const session = await getSession();

  if (!session || session.role !== ROLES.OFFICE) {
    throw new Error("Forbidden: Only office users can un-assign sub-users");
  }

  try {
    const validated = UnassignSubUsersSchema.parse(data);

    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Filter students based on selected organization
    let studentsToUnassign = validated.studentIds;
    if (validated.organizationId && validated.organizationId !== "all") {
      const orgId = parseInt(validated.organizationId);
      // Get sub-users for the selected organization
      const { data: orgSubUsers } = await supabase
        .from("office_sub_users")
        .select("sub_user_id")
        .eq("organization_id", orgId);

      const orgSubUserIds = orgSubUsers?.map((u: any) => u.sub_user_id) || [];

      // Get student clearance statuses to check assigned sub-user IDs
      const { data: studentStatuses } = await supabase
        .from("student_clearance_statuses")
        .select("id, assigned_sub_user_id")
        .in("id", validated.studentIds);

      studentsToUnassign = studentStatuses
        ?.filter((s: any) => s.assigned_sub_user_id && orgSubUserIds.includes(s.assigned_sub_user_id))
        .map((s: any) => s.id) || [];
    }

    // Remove sub-user assignments from selected students
    for (const studentId of studentsToUnassign) {
      if (validated.officeKey === "student_organization") {
        await supabase
          .from("student_clearance_statuses")
          .update({
            assigned_sub_user_id: null,
            sub_user_approved_at: null,
            sub_user_approved_by: null,
            sub_user_approval_remarks: null,
            // Also remove executive board assignment
            executive_board_assigned_at: null,
            executive_board_approved_at: null,
            executive_board_approval_remarks: null,
          })
          .eq("id", studentId);
      } else if (validated.officeKey?.toLowerCase()?.includes("student_government") || validated.officeKey === "ssg") {
        // For student government, remove all sub-user assignments from student_sub_user_assignments table
        await supabase
          .from("student_sub_user_assignments")
          .delete()
          .eq("student_clearance_status_id", studentId);

        // Also reset the main status record
        await supabase
          .from("student_clearance_statuses")
          .update({
            assigned_sub_user_id: null,
            sub_user_approved_at: null,
            sub_user_approved_by: null,
            sub_user_approval_remarks: null,
            executive_board_assigned_at: null,
            executive_board_approved_at: null,
            executive_board_approval_remarks: null,
          })
          .eq("id", studentId);
      } else {
        // For all other offices, remove both sub-user and executive board assignments
        await supabase
          .from("student_clearance_statuses")
          .update({
            assigned_sub_user_id: null,
            sub_user_approved_at: null,
            sub_user_approved_by: null,
            sub_user_approval_remarks: null,
            executive_board_assigned_at: null,
            executive_board_approved_at: null,
            executive_board_approval_remarks: null,
          })
          .eq("id", studentId);
      }
    }

    revalidatePath("/office/users");
    revalidatePath("/office/dashboard");

    return { message: "Sub-users un-assigned successfully." };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("office.users.unassignSubUsers", error);
    throw error;
  }
}

/**
 * Batch assign sub-users to multiple students at once
 */
export async function batchAssignSubUsers(
  data: z.infer<typeof BatchAssignSubUsersSchema>
): Promise<{ message: string }> {
  const session = await getSession();

  if (!session || session.role !== ROLES.OFFICE) {
    throw new Error("Forbidden: Only office users can assign sub-users");
  }

  try {
    const validated = BatchAssignSubUsersSchema.parse(data);

    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Batch update using Supabase's in() clause
    const { error } = await supabase
      .from("student_clearance_statuses")
      .update({
        assigned_sub_user_id: validated.subUserId,
        sub_user_approved_at: null,
        sub_user_approved_by: null,
        sub_user_approval_remarks: null,
      })
      .in("id", validated.studentIds);

    if (error) {
      throw new Error(`Failed to batch assign sub-users: ${error.message}`);
    }

    revalidatePath("/office/dashboard");

    return { message: `Successfully assigned sub-user to ${validated.studentIds.length} student(s).` };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("office.users.batchAssignSubUsers", error);
    throw error;
  }
}

/**
 * Batch unassign sub-users from multiple students at once
 */
export async function batchUnassignSubUsers(
  data: z.infer<typeof BatchUnassignSubUsersSchema>
): Promise<{ message: string }> {
  const session = await getSession();

  if (!session || session.role !== ROLES.OFFICE) {
    throw new Error("Forbidden: Only office users can un-assign sub-users");
  }

  try {
    const validated = BatchUnassignSubUsersSchema.parse(data);

    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Batch update using Supabase's in() clause
    const { error } = await supabase
      .from("student_clearance_statuses")
      .update({
        assigned_sub_user_id: null,
        sub_user_approved_at: null,
        sub_user_approved_by: null,
        sub_user_approval_remarks: null,
        executive_board_assigned_at: null,
        executive_board_approved_at: null,
        executive_board_approval_remarks: null,
      })
      .in("id", validated.studentIds);

    if (error) {
      throw new Error(`Failed to batch unassign sub-users: ${error.message}`);
    }

    revalidatePath("/office/dashboard");

    return { message: `Successfully unassigned sub-user from ${validated.studentIds.length} student(s).` };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("office.users.batchUnassignSubUsers", error);
    throw error;
  }
}

const CreateGovernorByPresidentSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  middleName: z.string().optional(),
  email: z.string().email("Invalid email format"),
  ismisId: z.string().min(1, "ISMIS ID is required"),
  course: z.string().min(1, "Course is required"),
});

export async function createGovernorByPresident(
  data: z.infer<typeof CreateGovernorByPresidentSchema>
): Promise<{ message: string }> {
  const session = await getOfficeSubUserSession();
  
  if (!session) {
    throw new Error("Forbidden: Office sub-user session required");
  }

  try {
    const validated = CreateGovernorByPresidentSchema.parse(data);

    const supabase = createAdminClient();
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    // Verify the current sub-user is a President in Student Government
    const { data: subUserData, error: subUserError } = await supabase
      .from("office_sub_users")
      .select("sub_user_id, position_id, office_key, campus_id")
      .eq("sub_user_id", session.subUserId)
      .single();

    if (subUserError || !subUserData) {
      throw new Error("Sub-user not found");
    }

    const isStudentGovernment = subUserData.office_key?.toLowerCase()?.includes("student_government") || subUserData.office_key === "ssg";
    
    if (!isStudentGovernment) {
      throw new Error("Only Student Government sub-users can create Governors");
    }

    // Get position title
    const { data: positionData } = await supabase
      .from("positions")
      .select("title")
      .eq("position_id", subUserData.position_id)
      .single();

    if (positionData?.title !== "President") {
      throw new Error("Only Presidents can create Governors");
    }

    // Get Governor position ID
    const { data: governorPosition } = await supabase
      .from("positions")
      .select("position_id")
      .eq("title", "Governor")
      .eq("campus_id", subUserData.campus_id)
      .single();

    if (!governorPosition) {
      throw new Error("Governor position not found for this campus");
    }

    // Generate a default password
    const defaultPassword = "BISU@2024";
    const hashedPassword = await bcrypt.hash(defaultPassword, 10);

    // Create the Governor sub-user
    const { data: insertedSubUser, error: insertError } = await supabase
      .from("office_sub_users")
      .insert({
        campus_id: subUserData.campus_id,
        office_key: subUserData.office_key,
        position_id: governorPosition.position_id,
        first_name: validated.firstName,
        last_name: validated.lastName,
        middle_name: validated.middleName || null,
        email: validated.email,
        ismis_id: validated.ismisId,
        password: hashedPassword,
        is_active: true,
        created_by: session.subUserId.toString(),
      })
      .select("sub_user_id")
      .single();

    if (insertError || !insertedSubUser) {
      throw new Error(`Failed to create Governor: ${insertError?.message}`);
    }

    // Get students matching the selected course
    const { data: students } = await supabase
      .from("students")
      .select("student_id, course")
      .eq("campus_id", subUserData.campus_id);

    if (!students) {
      throw new Error("No students found");
    }

    // Filter students by course (case-insensitive)
    const filteredStudents = students.filter((s: any) => 
      s.course.toLowerCase() === validated.course.toLowerCase()
    );

    // Get student clearance statuses for the current office
    const { data: clearanceOffices } = await supabase
      .from("clearance_offices")
      .select("office_id")
      .eq("office_key", subUserData.office_key)
      .eq("campus_id", subUserData.campus_id)
      .single();

    if (!clearanceOffices) {
      throw new Error("Clearance office not found");
    }

    // Get student clearance statuses
    const { data: clearanceStatuses } = await supabase
      .from("student_clearance_statuses")
      .select("id, student_id")
      .eq("office_id", clearanceOffices.office_id)
      .in("student_id", filteredStudents.map((s: any) => s.student_id));

    if (clearanceStatuses && clearanceStatuses.length > 0) {
      // Assign students to the Governor
      const { assignSubUserToStudent } = await import("./office-evaluation-actions");
      
      for (const status of clearanceStatuses) {
        await assignSubUserToStudent(status.id, insertedSubUser.sub_user_id);
      }
    }

    revalidatePath("/office-signatory/dashboard");

    return { 
      message: `Governor created successfully and assigned to ${clearanceStatuses?.length || 0} students with course ${validated.course}. Default password: ${defaultPassword}` 
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      throw new Error(`${firstError.message}`);
    }
    logServerError("office.users.createGovernorByPresident", error);
    throw error;
  }
}

export async function deleteOfficeSubUser(subUserId: number): Promise<{ message: string }> {
  const session = await getSession();
  
  if (!session || session.role !== ROLES.OFFICE) {
    throw new Error("Forbidden: Only office users can delete sub-users");
  }

  const campusScope = session.campus;
  const officeScope = session.office;

  if (!campusScope || !officeScope) {
    throw new Error("Campus and office must be assigned");
  }

  try {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const supabase = createAdminClient();
    
    if (!supabase) {
      throw new Error("Database is not configured.");
    }

    const campusId = CAMPUS_ID_BY_NAME[campusScope];
    if (!campusId) {
      throw new Error(`Campus "${campusScope}" not found.`);
    }

    // Delete from office_sub_users table
    const { error: deleteError } = await supabase
      .from("office_sub_users")
      .delete()
      .eq("sub_user_id", subUserId)
      .eq("campus_id", campusId)
      .eq("office_key", officeScope);

    if (deleteError) {
      throw new Error(`Failed to delete sub-user: ${deleteError.message}`);
    }
    
    revalidatePath("/office/users");
    revalidatePath("/office/dashboard");

    return { message: "Sub-user deleted successfully." };
  } catch (error) {
    logServerError("office.users.deleteSubUser", error);
    throw error;
  }
}
