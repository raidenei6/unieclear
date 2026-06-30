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

    const body = await request.json();
    const { type_name, description } = body;
    const { id } = await params;
    const typeId = parseInt(id);

    if (!type_name || !type_name.trim()) {
      return NextResponse.json(
        { message: "Clearance type name is required" },
        { status: 400 }
      );
    }

    // Check if type name already exists (excluding current type)
    const { data: existing } = await supabase
      .from("clearance_types")
      .select("type_id")
      .eq("type_name", type_name.trim())
      .neq("type_id", typeId)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { message: "Clearance type with this name already exists" },
        { status: 400 }
      );
    }

    const { data: clearanceType, error } = await supabase
      .from("clearance_types")
      .update({
        type_name: type_name.trim(),
        description: description || null,
      })
      .eq("type_id", typeId)
      .select()
      .single();

    if (error || !clearanceType) {
      return NextResponse.json(
        { message: `Failed to update clearance type: ${error?.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ clearanceType }, { status: 200 });
  } catch (error) {
    console.error("Error updating clearance type:", error);
    return NextResponse.json(
      { message: "Internal server error" },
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
    const typeId = parseInt(id);

    // Check if clearance type is being used in any clearances
    const { data: existingClearances } = await supabase
      .from("clearances")
      .select("clearance_id")
      .eq("clearance_type", typeId)
      .limit(1);

    if (existingClearances && existingClearances.length > 0) {
      return NextResponse.json(
        { message: "Cannot delete clearance type that is in use" },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from("clearance_types")
      .delete()
      .eq("type_id", typeId);

    if (error) {
      return NextResponse.json(
        { message: `Failed to delete clearance type: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Error deleting clearance type:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}
