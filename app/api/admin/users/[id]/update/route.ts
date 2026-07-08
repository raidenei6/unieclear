import { NextRequest, NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { CAMPUS_ID_BY_NAME } from "@/lib/constants";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    const { id } = await params;
    
    if (!session || !hasRole(session, "admin")) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const {
      firstName,
      lastName,
      email,
      office,
      systems,
      designationId,
    } = body;

    // Support multi-role: accept a `roles` array, falling back to the single
    // `role` field for backward compatibility. The primary role (used by the
    // staff_users/profiles/users tables) is the first role in the list.
    const roles: string[] =
      Array.isArray(body.roles) && body.roles.length > 0
        ? body.roles
        : body.role
          ? [body.role]
          : [];
    const role = roles[0] ?? "";
    // hasOfficeRole: true if role is not a student (designation-based roles need office)
    const hasOfficeRole = !roles.includes("student");

    // Validate required fields
    if (!firstName || !lastName) {
      return NextResponse.json(
        { message: "Missing required fields" },
        { status: 400 }
      );
    }

    if (roles.length === 0) {
      return NextResponse.json(
        { message: "At least one role must be selected" },
        { status: 400 }
      );
    }

    if (hasOfficeRole && !office) {
      return NextResponse.json(
        { message: "Office is required for office staff" },
        { status: 400 }
      );
    }

    if (!systems || systems.length === 0) {
      return NextResponse.json(
        { message: "At least one system must be selected" },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    if (!supabase) {
      return NextResponse.json(
        { message: "Supabase admin client not configured" },
        { status: 500 }
      );
    }

    const campusScope = session.campus;
    const campusId = CAMPUS_ID_BY_NAME[campusScope];

    if (!campusId) {
      return NextResponse.json(
        { message: "Campus not found" },
        { status: 400 }
      );
    }

    const userId = parseInt(id, 10);

    // Fetch the user from the users table
    const { data: user, error: fetchError } = await supabase
      .from("users")
      .select("*")
      .eq("ismis_id", userId)
      .eq("campus_id", campusId)
      .maybeSingle();

    if (fetchError || !user) {
      return NextResponse.json(
        { message: `Failed to fetch user: ${fetchError?.message || "User not found"}` },
        { status: 404 }
      );
    }

    // designationId is now sent as a number (designation_id) from the form
    let designationIdValue = designationId || null;

    // Update the users table
    const updateData: any = {
      first_name: firstName,
      last_name: lastName,
      role: role,
      systems: systems,
    };

    if (email?.trim()) {
      updateData.email = email.trim();
    }

    if (hasOfficeRole && office) {
      updateData.office = office;
    } else if (!hasOfficeRole) {
      updateData.office = null;
    }

    if (designationIdValue) {
      updateData.designation_id = designationIdValue;
    }

    const { error: updateError } = await supabase
      .from("users")
      .update(updateData)
      .eq("user_id", user.user_id);

    if (updateError) {
      return NextResponse.json(
        { message: `Failed to update user: ${updateError.message}` },
        { status: 500 }
      );
    }

    // Update user roles - delete existing and insert new (multi-role).
    // user_roles.user_id references profiles(id), which equals auth_user_id.
    const authUserId = user.auth_user_id;
    const userUuid = user.user_id;

    // Update Supabase Auth user if email changed
    if (authUserId && email?.trim()) {
      const { error: authUpdateError } = await supabase.auth.admin.updateUserById(
        authUserId,
        { email: email.trim() }
      );

      if (authUpdateError) {
        console.error("Failed to update auth user email:", authUpdateError);
        // Don't fail the request if auth update fails, but log it
      }
    }

    if (authUserId) {
      const { error: deleteRolesError } = await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", authUserId);

      if (deleteRolesError) {
        console.error("Failed to delete existing user roles:", deleteRolesError);
      }

      const userRoleRecords = roles.map((r: string) => ({
        user_id: authUserId,
        user_uuid: userUuid,
        role: r,
      }));

      const { error: insertRolesError } = await supabase
        .from("user_roles")
        .insert(userRoleRecords);

      if (insertRolesError) {
        console.error("Failed to insert user roles:", insertRolesError);
      }
    }

    return NextResponse.json(
      { message: "User updated successfully" },
      { status: 200 }
    );

  } catch (error) {
    console.error("Error updating user:", error);
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Failed to update user" },
      { status: 500 }
    );
  }
}
