import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createAdminClient();
    if (!supabase) {
      return NextResponse.json(
        { message: "Supabase admin client is not configured." },
        { status: 500 }
      );
    }

    const { id } = await params;
    const body = await request.json();
    const { role_name, display_name, description } = body;

    if (!role_name || !display_name) {
      return NextResponse.json(
        { message: "Role name and display name are required" },
        { status: 400 }
      );
    }

    const { data: role, error } = await supabase
      .from("user_roles")
      .update({
        role_name: role_name.toLowerCase().replace(/\s+/g, "_"),
        display_name: display_name,
        description: description || null,
        updated_at: new Date().toISOString(),
      })
      .eq("role_id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { message: `Failed to update role: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ role }, { status: 200 });
  } catch (error) {
    console.error("Error updating role:", error);
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Failed to update role" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createAdminClient();
    if (!supabase) {
      return NextResponse.json(
        { message: "Supabase admin client is not configured." },
        { status: 500 }
      );
    }

    const { id } = await params;

    // Get the role_name first
    const { data: roleData, error: roleError } = await supabase
      .from("user_roles")
      .select("role_name")
      .eq("role_id", id)
      .maybeSingle();

    if (roleError || !roleData) {
      return NextResponse.json(
        { message: "Role not found" },
        { status: 404 }
      );
    }

    // Check if role is in use by staff_users using the role_name
    const { data: staffUsers, error: checkError } = await supabase
      .from("staff_users")
      .select("ismis_id")
      .eq("role", roleData.role_name)
      .limit(1);

    if (checkError) {
      return NextResponse.json(
        { message: `Failed to check role usage: ${checkError.message}` },
        { status: 500 }
      );
    }

    if (staffUsers && staffUsers.length > 0) {
      return NextResponse.json(
        { message: "Cannot delete role that is in use by staff users" },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from("user_roles")
      .delete()
      .eq("role_id", id);

    if (error) {
      return NextResponse.json(
        { message: `Failed to delete role: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ message: "Role deleted successfully" }, { status: 200 });
  } catch (error) {
    console.error("Error deleting role:", error);
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Failed to delete role" },
      { status: 500 }
    );
  }
}
