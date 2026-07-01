import { NextRequest, NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { CAMPUS_ID_BY_NAME } from "@/lib/constants";
import bcrypt from "bcrypt";

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();

    if (!session || !hasRole(session, "admin")) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const {
      firstName,
      middleName,
      lastName,
      ismisId,
      password,
      email,
      role,
      roles,
      campus,
      office,
      reiSubDepartment,
      systems,
      postgraduateEducationId,
      departmentId,
      designationId,
      collegeId,
    } = body;

    // Validate required fields
    if (!firstName || !lastName || !ismisId || !password || !email) {
      return NextResponse.json(
        { message: "Missing required fields" },
        { status: 400 }
      );
    }

    if (!roles || roles.length === 0) {
      return NextResponse.json(
        { message: "At least one role must be selected" },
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
    const campusId = CAMPUS_ID_BY_NAME[campusScope || campus];

    if (!campusId) {
      return NextResponse.json(
        { message: "Campus not found" },
        { status: 400 }
      );
    }

    // Check if email already exists in users table
    const { data: existingUser, error: emailCheckError } = await supabase
      .from("users")
      .select("email")
      .eq("email", email.trim())
      .maybeSingle();

    if (emailCheckError) {
      return NextResponse.json(
        { message: `Error checking existing email: ${emailCheckError.message}` },
        { status: 500 }
      );
    }

    if (existingUser) {
      return NextResponse.json(
        { message: `A user with this email already exists` },
        { status: 400 }
      );
    }

    // Check if username already exists in users table
    const username = `${firstName.toLowerCase().replace(/\s+/g, "")}.${lastName.toLowerCase().replace(/\s+/g, "")}.${ismisId}`;
    const { data: existingUsername, error: usernameCheckError } = await supabase
      .from("users")
      .select("username")
      .eq("username", username)
      .maybeSingle();

    if (usernameCheckError) {
      return NextResponse.json(
        { message: `Error checking existing username: ${usernameCheckError.message}` },
        { status: 500 }
      );
    }

    if (existingUsername) {
      return NextResponse.json(
        { message: `A user with this username already exists` },
        { status: 400 }
      );
    }

    // Check if login_id already exists in profiles table
    const { data: existingProfile, error: profileCheckError } = await supabase
      .from("profiles")
      .select("login_id")
      .eq("login_id", String(ismisId))
      .maybeSingle();

    if (profileCheckError) {
      return NextResponse.json(
        { message: `Error checking existing login ID: ${profileCheckError.message}` },
        { status: 500 }
      );
    }

    if (existingProfile) {
      return NextResponse.json(
        { message: `A user with ISMIS ID ${ismisId} already exists` },
        { status: 400 }
      );
    }

    // Create Supabase auth user
    const emailToUse = email.trim();
    const primaryRole = role || roles[0];

    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: emailToUse,
      password: password,
      email_confirm: true,
      user_metadata: {
        full_name: `${firstName} ${lastName}`,
        ismis_id: String(ismisId),
        role: primaryRole,
      },
    });

    if (authError) {
      const errorMsg = authError.message || JSON.stringify(authError);
      
      if (errorMsg.includes("already been registered") || errorMsg.includes("already registered")) {
        return NextResponse.json(
          { message: `A user with this email already exists` },
          { status: 400 }
        );
      }

      return NextResponse.json(
        { message: `Failed to create auth account: ${errorMsg}` },
        { status: 500 }
      );
    }

    if (!authData.user) {
      return NextResponse.json(
        { message: "Failed to create auth user: No user returned" },
        { status: 500 }
      );
    }

    const authUserId = authData.user.id;

    // Create minimal profile record to satisfy foreign key constraint
    const { error: profileError } = await supabase
      .from("profiles")
      .insert({
        id: authUserId,
        login_id: String(ismisId),
        role: primaryRole,
        campus_id: campusId,
        full_name: `${firstName} ${lastName}`,
      });

    if (profileError) {
      await supabase.auth.admin.deleteUser(authUserId);
      return NextResponse.json(
        { message: `Failed to create profile: ${profileError.message}` },
        { status: 500 }
      );
    }

    // designationId is now sent as a number (designation_id) from the form
    let designationIdValue = designationId || null;

    // Insert into users table with all fields
    const hashedPassword = await bcrypt.hash(password, 10);
    const usersData: any = {
      username: username,
      email: emailToUse,
      password: hashedPassword,
      first_name: firstName,
      middle_name: middleName || null,
      last_name: lastName,
      contact_number: null,
      role: primaryRole,
      is_active: true,
      auth_user_id: authUserId,
      ismis_id: parseInt(ismisId, 10),
      designation_id: designationIdValue,
      office: office || null,
      rei_sub_department: reiSubDepartment || null,
      department_id: departmentId || null,
      postgraduate_education_id: postgraduateEducationId || null,
      college_id: collegeId || null,
      campus_id: campusId,
      systems: systems || [],
    };

    const { error: usersError } = await supabase
      .from("users")
      .insert(usersData);

    if (usersError) {
      await supabase.auth.admin.deleteUser(authUserId);
      return NextResponse.json(
        { message: `Failed to create user: ${usersError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { message: "User created successfully" },
      { status: 200 }
    );

  } catch (error) {
    console.error("Error creating user:", error);
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Failed to create user" },
      { status: 500 }
    );
  }
}
