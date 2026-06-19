import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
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

    if (!type_name || !type_name.trim()) {
      return NextResponse.json(
        { message: "Clearance type name is required" },
        { status: 400 }
      );
    }

    // Check if type already exists
    const { data: existing } = await supabase
      .from("clearance_types")
      .select("type_id")
      .eq("type_name", type_name.trim())
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { message: "Clearance type with this name already exists" },
        { status: 400 }
      );
    }

    const { data: clearanceType, error } = await supabase
      .from("clearance_types")
      .insert({
        type_name: type_name.trim(),
        description: description || null,
      })
      .select()
      .single();

    if (error || !clearanceType) {
      return NextResponse.json(
        { message: `Failed to create clearance type: ${error?.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ clearanceType }, { status: 201 });
  } catch (error) {
    console.error("Error creating clearance type:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}
