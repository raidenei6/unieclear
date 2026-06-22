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
      office,
      systems,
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
    const hasOfficeRole = roles.includes("office");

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

    // Update staff user
    const updateData: any = {
      first_name: firstName,
      last_name: lastName,
      role: role,
    };

    if (email?.trim()) {
      updateData.email = email.trim();
    }

    if (hasOfficeRole && office) {
      updateData.office = office;
    } else if (!hasOfficeRole) {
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

    if (hasOfficeRole && office) {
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

    // The staff record holds the stable auth identity. We anchor everything
    // (users row + system_access) on auth_user_id so edits stay connected even
    // when the name or email changes.
    const { data: staffUser, error: staffFetchError } = await supabase
      .from("staff_users")
      .select("auth_user_id, first_name, last_name, email")
      .eq("ismis_id", userId)
      .maybeSingle();

    if (staffFetchError) {
      console.error("Failed to fetch staff user:", staffFetchError);
    }

    const authUserId = staffUser?.auth_user_id;

    // Locate the matching users-table row. Prefer the stable auth_user_id link;
    // fall back to the legacy username/email lookup for rows created before the
    // link existed, then self-heal them by writing auth_user_id back.
    let userRecord:
      | { user_id: string; auth_user_id: string | null }
      | null = null;

    if (authUserId) {
      const { data } = await supabase
        .from("users")
        .select("user_id, auth_user_id")
        .eq("auth_user_id", authUserId)
        .maybeSingle();
      userRecord = data;
    }

    if (!userRecord) {
      const oldUsername = staffUser
        ? `${staffUser.first_name.toLowerCase()}.${staffUser.last_name.toLowerCase()}`
        : `${firstName.toLowerCase()}.${lastName.toLowerCase()}`;

      const { data: byUsername } = await supabase
        .from("users")
        .select("user_id, auth_user_id")
        .eq("username", oldUsername)
        .maybeSingle();
      userRecord = byUsername;

      const legacyEmail = staffUser?.email || email;
      if (!userRecord && legacyEmail?.trim()) {
        const { data: byEmail } = await supabase
          .from("users")
          .select("user_id, auth_user_id")
          .eq("email", legacyEmail.trim())
          .maybeSingle();
        userRecord = byEmail;
      }
    }

    // Update the users table row (and self-heal the auth link if it was missing).
    if (userRecord) {
      const usersData: any = {
        first_name: firstName,
        last_name: lastName,
        role: role,
      };

      if (email?.trim()) {
        usersData.email = email.trim();
      }
      if (authUserId && !userRecord.auth_user_id) {
        usersData.auth_user_id = authUserId;
      }

      const { error: usersError } = await supabase
        .from("users")
        .update(usersData)
        .eq("user_id", userRecord.user_id);

      if (usersError) {
        console.error("Failed to update users table:", usersError);
      }
    }

    const userUuid = userRecord?.user_id;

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

    // Update user roles - delete existing and insert new (multi-role).
    // user_roles.user_id references profiles(id), which equals auth_user_id.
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
