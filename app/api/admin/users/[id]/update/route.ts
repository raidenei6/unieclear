import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { CAMPUS_ID_BY_NAME } from "@/lib/constants";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    const { id } = await params;
    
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
      email,
      role,
      office,
      systems,
    } = body;

    // Validate required fields
    if (!firstName || !lastName) {
      return NextResponse.json(
        { message: "Missing required fields" },
        { status: 400 }
      );
    }

    if (role === "office" && !office) {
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

    // Update staff user
    const updateData: any = {
      first_name: firstName,
      last_name: lastName,
      role: role,
    };

    if (email?.trim()) {
      updateData.email = email.trim();
    }

    if (role === "office" && office) {
      updateData.office = office;
    } else if (role !== "office") {
      updateData.office = null;
    }

    const { error: updateError } = await supabase
      .from("staff_users")
      .update(updateData)
      .eq("ismis_id", userId)
      .eq("campus_id", campusId);

    if (updateError) {
      return NextResponse.json(
        { message: `Failed to update user: ${updateError.message}` },
        { status: 500 }
      );
    }

    // Update profile
    const profileData: any = {
      full_name: `${firstName} ${lastName}`,
      role: role,
    };

    if (email?.trim()) {
      profileData.email = email.trim();
    }

    if (role === "office" && office) {
      profileData.office = office;
    } else {
      profileData.office = null;
    }

    const { error: profileError } = await supabase
      .from("profiles")
      .update(profileData)
      .eq("login_id", userId.toString());

    if (profileError) {
      console.error("Failed to update profile:", profileError);
    }

    // Fetch current staff user to get old name for username lookup
    const { data: currentStaffUser, error: currentStaffError } = await supabase
      .from("staff_users")
      .select("first_name, last_name, email")
      .eq("ismis_id", userId)
      .maybeSingle();

    if (currentStaffError) {
      console.error("Failed to fetch current staff user:", currentStaffError);
    }

    // Construct old username from current staff user data
    const oldUsername = currentStaffUser
      ? `${currentStaffUser.first_name.toLowerCase()}.${currentStaffUser.last_name.toLowerCase()}`
      : `${firstName.toLowerCase()}.${lastName.toLowerCase()}`;

    // Fetch current user record from users table using old username
    const { data: currentUser, error: currentUserError } = await supabase
      .from("users")
      .select("username, user_id")
      .eq("username", oldUsername)
      .maybeSingle();

    // If not found by old username, try to find by email
    let userRecord = currentUser;
    if (!userRecord && email?.trim()) {
      const { data: userByEmail } = await supabase
        .from("users")
        .select("username, user_id")
        .eq("email", email.trim())
        .maybeSingle();
      userRecord = userByEmail;
    }

    // Update users table
    if (userRecord) {
      const usersData: any = {
        first_name: firstName,
        last_name: lastName,
        role: role,
      };

      if (email?.trim()) {
        usersData.email = email.trim();
      }

      const { error: usersError } = await supabase
        .from("users")
        .update(usersData)
        .eq("username", userRecord.username);

      if (usersError) {
        console.error("Failed to update users table:", usersError);
      }
    }

    // Fetch auth_user_id and user_uuid for system access
    const { data: staffUser, error: staffFetchError } = await supabase
      .from("staff_users")
      .select("auth_user_id")
      .eq("ismis_id", userId)
      .maybeSingle();

    // Use the user_id from the fetched user record or fetch it
    let userUuid = userRecord?.user_id;
    if (!userUuid && email?.trim()) {
      const { data: userByLatestEmail } = await supabase
        .from("users")
        .select("user_id")
        .eq("email", email.trim())
        .maybeSingle();
      userUuid = userByLatestEmail?.user_id;
    }

    const authUserId = staffUser?.auth_user_id;

    // Update system access - delete existing and insert new
    const { error: deleteError } = await supabase
      .from("system_access")
      .delete()
      .eq("user_type", "staff")
      .eq("user_id", userId);

    if (deleteError) {
      console.error("Failed to delete existing system access:", deleteError);
    }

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
        console.error("Failed to update system access:", systemAccessError);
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
