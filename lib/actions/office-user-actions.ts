"use server";

import { revalidatePath } from "next/cache";
import { getSession, ROLES } from "@/lib/auth";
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
  designationId: z.number().optional(),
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
  password: z.string().min(8, "Password must be at least 8 characters").max(20, "Password must be at most 20 characters"),
  organizationId: z.number(),
  isCountersigner: z.boolean().default(false),
  studentIds: z.array(z.number()),
  studentCourses: z.array(z.string()),
});

const UnassignSubUsersSchema = z.object({
  officeKey: z.string(),
  organizationId: z.string().optional(), // "all" or specific org ID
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

    // For student organization office, automatically use ADVISER FOR ORG designation
    let designationId = validated.designationId;
    if (officeScope === "student_organization" && validated.organizationId) {
      const { data: designationData } = await supabase
        .from("designations")
        .select("designation_id")
        .eq("designation_key", "adviser_for_org")
        .single();

      if (designationData) {
        designationId = designationData.designation_id;
      }
    }

    // For student government office, use position_id instead of designation_id
    let positionId = validated.positionId;
    if (officeScope === "student_government" || officeScope === "ssg") {
      designationId = undefined; // Clear designation_id for student government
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
        designation_id: designationId || null,
        position_id: positionId || null,
        is_countersigner: validated.isCountersigner,
        created_by: session.uid || '',
      })
      .select("sub_user_id")
      .single();

    if (insertError || !insertedSubUser) {
      throw new Error(`Failed to create sub-user: ${insertError?.message}`);
    }

    // Send magic link email to the new sub-user
    try {
      const token = await createOfficeSubUserMagicLink(insertedSubUser.sub_user_id, validated.email);
      const magicLinkUrl = buildOfficeSubUserMagicLinkUrl(token);
      const userName = `${validated.lastName}, ${validated.firstName}`;
      
      // Get organization name
      let organizationName = "your organization";
      if (validated.organizationId) {
        const { data: org } = await supabase
          .from("organizations")
          .select("title")
          .eq("organization_id", validated.organizationId)
          .single();
        if (org) {
          organizationName = org.title;
        }
      }
      
      const emailHtml = generateOfficeSubUserMagicLinkEmailHtml(magicLinkUrl, userName, organizationName);
      await sendEmail({
        to: validated.email,
        subject: "BISU E-Clearance - Sub-User Assignment",
        html: emailHtml,
      });
    } catch (emailError) {
      console.error("Failed to send email to sub-user:", emailError);
      // Don't fail the sub-user creation if email fails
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

    // For student organization office, automatically use ADVISER FOR ORG designation
    let designationId: number | undefined;
    if (officeScope === "student_organization" && validated.organizationId) {
      const { data: designationData } = await supabase
        .from("designations")
        .select("designation_id")
        .eq("designation_key", "adviser_for_org")
        .single();

      if (designationData) {
        designationId = designationData.designation_id;
      }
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
        designation_id: designationId || null,
        position_id: null,
        is_countersigner: validated.isCountersigner,
        created_by: session.uid || '',
      })
      .select("sub_user_id")
      .single();

    if (insertError || !insertedSubUser) {
      throw new Error(`Failed to create sub-user: ${insertError?.message}`);
    }

    // Send magic link email to the new sub-user
    try {
      const token = await createOfficeSubUserMagicLink(insertedSubUser.sub_user_id, validated.email);
      const magicLinkUrl = buildOfficeSubUserMagicLinkUrl(token);
      const userName = `${validated.lastName}, ${validated.firstName}`;

      // Get organization name
      let organizationName = "your organization";
      if (validated.organizationId) {
        const { data: org } = await supabase
          .from("organizations")
          .select("title")
          .eq("organization_id", validated.organizationId)
          .single();
        if (org) {
          organizationName = org.title;
        }
      }

      const emailHtml = generateOfficeSubUserMagicLinkEmailHtml(magicLinkUrl, userName, organizationName);
      await sendEmail({
        to: validated.email,
        subject: "BISU E-Clearance - Sub-User Assignment",
        html: emailHtml,
      });
    } catch (emailError) {
      console.error("Failed to send email to sub-user:", emailError);
      // Don't fail the sub-user creation if email fails
    }

    // Assign students to the new sub-user based on organization
    const { assignSubUserToStudent } = await import("./office-evaluation-actions");

    console.log("Assigning students to organization:", validated.organizationId);
    console.log("Student IDs:", validated.studentIds);
    console.log("Student courses:", validated.studentCourses);

    // Get the organization code for the selected organization
    const { data: selectedOrg } = await supabase
      .from("organizations")
      .select("organization_code")
      .eq("organization_id", validated.organizationId)
      .single();

    console.log("Selected organization code:", selectedOrg?.organization_code);

    // Map organization code to course
    const orgCodeToCourse: Record<string, string> = {
      "YTAB": "BSCS",
      "HALA": "HM",
      "OLAH": "BEed",
    };

    const targetCourse = selectedOrg?.organization_code ? orgCodeToCourse[selectedOrg.organization_code] : null;

    console.log("Target course for this organization:", targetCourse);

    for (let i = 0; i < validated.studentIds.length; i++) {
      const studentId = validated.studentIds[i];
      const studentCourse = validated.studentCourses[i];

      console.log(`Processing student ${studentId} with course ${studentCourse}`);

      // Only assign if student course matches the organization's target course
      if (targetCourse && studentCourse === targetCourse) {
        console.log(`Student course matches organization, assigning to sub-user ${insertedSubUser.sub_user_id}`);
        await assignSubUserToStudent(studentId, insertedSubUser.sub_user_id);
      } else {
        console.log(`Student course ${studentCourse} does not match target course ${targetCourse}, skipping assignment`);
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
        // For student government, remove all sub-user assignments
        await supabase
          .from("student_clearance_status_assignments")
          .delete()
          .eq("clearance_status_id", studentId);

        // Also remove executive board assignment
        await supabase
          .from("student_clearance_statuses")
          .update({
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
