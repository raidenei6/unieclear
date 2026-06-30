import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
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
    const { designation_key, display_name, description } = body;

    if (!designation_key || !display_name) {
      return NextResponse.json(
        { message: "Designation key and display name are required" },
        { status: 400 }
      );
    }

    const { data: designation, error } = await supabase
      .from("designations")
      .update({
        designation_key: designation_key.toLowerCase().replace(/\s+/g, "_"),
        display_name: display_name,
        description: description || null,
        updated_at: new Date().toISOString(),
      })
      .eq("designation_id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { message: `Failed to update designation: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ designation }, { status: 200 });
  } catch (error) {
    console.error("Error updating designation:", error);
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Failed to update designation" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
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

    // Get the designation_key first
    const { data: designationData, error: designationError } = await supabase
      .from("designations")
      .select("designation_key")
      .eq("designation_id", id)
      .maybeSingle();

    if (designationError || !designationData) {
      return NextResponse.json(
        { message: "Designation not found" },
        { status: 404 }
      );
    }

    // Check if designation is in use by users
    const { data: staffUsers, error: staffCheckError } = await supabase
      .from("users")
      .select("ismis_id")
      .eq("designation_id", id)
      .limit(1);

    if (staffCheckError) {
      return NextResponse.json(
        { message: `Failed to check designation usage: ${staffCheckError.message}` },
        { status: 500 }
      );
    }

    if (staffUsers && staffUsers.length > 0) {
      return NextResponse.json(
        { message: "Cannot delete designation that is in use by users" },
        { status: 400 }
      );
    }

    // Check if designation is in use by profiles
    const { data: profiles, error: profileCheckError } = await supabase
      .from("profiles")
      .select("id")
      .eq("designation_id", id)
      .limit(1);

    if (profileCheckError) {
      return NextResponse.json(
        { message: `Failed to check designation usage: ${profileCheckError.message}` },
        { status: 500 }
      );
    }

    if (profiles && profiles.length > 0) {
      return NextResponse.json(
        { message: "Cannot delete designation that is in use by users" },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from("designations")
      .delete()
      .eq("designation_id", id);

    if (error) {
      return NextResponse.json(
        { message: `Failed to delete designation: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ message: "Designation deleted successfully" }, { status: 200 });
  } catch (error) {
    console.error("Error deleting designation:", error);
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Failed to delete designation" },
      { status: 500 }
    );
  }
}
