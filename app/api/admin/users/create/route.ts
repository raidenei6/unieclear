import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { CAMPUS_ID_BY_NAME } from "@/lib/constants";
import bcrypt from "bcrypt";

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    
    if (!session || session.role !== "admin") {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const {
      firstName,
      lastName,
      ismisId,
      password,
      email,
      role,
      roles,
      campus,
      office,
      systems,
      postgraduateEducationId,
      departmentId,
      rank,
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

    if (roles.includes("office") && !office) {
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
    const campusId = CAMPUS_ID_BY_NAME[campusScope || campus];

    if (!campusId) {
      return NextResponse.json(
        { message: "Campus not found" },
        { status: 400 }
      );
    }

    // Get campus admin ID
    const { data: adminData, error: adminError } = await supabase
      .from("campus_admins")
      .select("c_admin_id")
      .eq("campus_id", campusId)
      .maybeSingle();

    if (adminError || !adminData) {
      return NextResponse.json(
        { message: "No campus admin found for this campus" },
        { status: 400 }
      );
    }

    const cAdminId = adminData.c_admin_id;
    const userId = parseInt(ismisId, 10);

    // Check if staff user already exists by ISMIS ID
    const { data: existingStaff, error: checkError } = await supabase
      .from("staff_users")
      .select("ismis_id, role")
      .eq("ismis_id", userId)
      .maybeSingle();

    if (checkError) {
      return NextResponse.json(
        { message: `Error checking existing user: ${checkError.message}` },
        { status: 500 }
      );
    }

    if (existingStaff) {
      return NextResponse.json(
        { message: `A user with this ISMIS ID already exists with role: ${existingStaff.role}` },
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
    const username = `${firstName.toLowerCase()}.${lastName.toLowerCase()}`;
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

    // Create Supabase auth user
    const emailToUse = email.trim();
    const primaryRole = role || roles[0]; // Use primary role for backward compatibility

    const metadata: Record<string, any> = {
      login_id: String(userId),
      role: primaryRole,
      campus_id: String(campusId),
      full_name: `${firstName} ${lastName}`,
      ismis_id: String(userId),
    };

    if (roles.includes("office") && office) {
      metadata.office = office;
    }
    if (email?.trim()) {
      metadata.email = email.trim();
    }

    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: emailToUse,
      password: password,
      email_confirm: true,
      user_metadata: metadata,
    });

    if (authError) {
      const errorMsg = authError.message || JSON.stringify(authError);
      
      if (errorMsg.includes("already been registered") || errorMsg.includes("already registered")) {
        return NextResponse.json(
          { message: `A user with ISMIS ID ${userId} already exists` },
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

    // Upsert profile
    const profileData: any = {
      id: authUserId,
      login_id: String(userId),
      role: primaryRole,
      campus_id: campusId,
      full_name: `${firstName} ${lastName}`,
    };

    if (roles.includes("office") && office) {
      profileData.office = office;
    }
    if (email?.trim()) {
      profileData.email = email.trim();
    }
    if (postgraduateEducationId) {
      profileData.postgraduate_education_id = postgraduateEducationId;
    }
    if (departmentId) {
      profileData.department_id = departmentId;
    }
    if (rank) {
      profileData.rank = rank;
    }

    const { error: profileError } = await supabase
      .from("profiles")
      .upsert(profileData, { onConflict: "id" });

    if (profileError) {
      await supabase.auth.admin.deleteUser(authUserId);
      return NextResponse.json(
        { message: `Failed to create profile: ${profileError.message}` },
        { status: 500 }
      );
    }

    // Insert staff user
    const staffUserData: any = {
      ismis_id: userId,
      c_admin_id: cAdminId,
      campus_id: campusId,
      role: primaryRole,
      first_name: firstName,
      last_name: lastName,
      status: "active",
      auth_user_id: authUserId,
    };

    if (roles.includes("office") && office) {
      staffUserData.office = office;
    }
    if (email?.trim()) {
      staffUserData.email = email.trim();
    }
    if (postgraduateEducationId) {
      staffUserData.postgraduate_education_id = postgraduateEducationId;
    }

    const { error: insertError } = await supabase
      .from("staff_users")
      .insert(staffUserData);

    if (insertError) {
      await supabase.auth.admin.deleteUser(authUserId);
      return NextResponse.json(
        { message: `Failed to create staff user: ${insertError.message}` },
        { status: 500 }
      );
    }

    // Insert into users table
    const hashedPassword = await bcrypt.hash(password, 10);
    const usersData: any = {
      username: username,
      email: emailToUse,
      password: hashedPassword,
      first_name: firstName,
      middle_name: null,
      last_name: lastName,
      contact_number: null,
      role: primaryRole,
      is_active: true,
      auth_user_id: authUserId,
    };

    const { error: usersError } = await supabase
      .from("users")
      .insert(usersData);

    if (usersError) {
      // Log error but don't fail the operation since staff user was already created
      console.error("Failed to insert into users table:", usersError);
    }

    // Fetch the user_id from users table for system access
    const { data: userRecord, error: userFetchError } = await supabase
      .from("users")
      .select("user_id")
      .eq("username", username)
      .maybeSingle();

    const userUuid = userRecord?.user_id;

    // Insert system access records
    // Fetch system IDs from systems table
    const { data: systemsData, error: systemsError } = await supabase
      .from("systems")
      .select("id, system_key")
      .eq("campus_id", campusId)
      .in("system_key", systems);

    if (systemsError) {
      console.error("Failed to fetch systems:", systemsError);
    }

    const systemKeyToIdMap = new Map(
      (systemsData ?? []).map((s: any) => [s.system_key, s.id])
    );

    const systemAccessRecords = systems
      .map((system: string) => {
        const systemId = systemKeyToIdMap.get(system);
        if (!systemId) return null;
        return {
          user_type: "staff",
          user_id: userId,
          system_id: systemId,
          auth_user_id: authUserId,
          user_uuid: userUuid,
        };
      })
      .filter((record: any) => record !== null);

    if (systemAccessRecords.length > 0) {
      const { error: systemAccessError } = await supabase
        .from("system_access")
        .insert(systemAccessRecords);

      if (systemAccessError) {
        console.error("Failed to insert system access:", systemAccessError);
        // Don't fail the whole operation if system access fails, just log it
      }
    }

    // Insert roles into user_roles table
    const userRoleRecords = roles.map((r: string) => ({
      user_id: authUserId,
      user_uuid: userUuid,
      role: r,
    }));

    if (userRoleRecords.length > 0) {
      const { error: userRolesError } = await supabase
        .from("user_roles")
        .insert(userRoleRecords);

      if (userRolesError) {
        console.error("Failed to insert user roles:", userRolesError);
        // Don't fail the whole operation if user roles insertion fails, just log it
      }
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
