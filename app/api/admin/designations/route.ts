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
    const { designation_key, display_name, description } = body;

    if (!designation_key || !display_name) {
      return NextResponse.json(
        { message: "Designation key and display name are required" },
        { status: 400 }
      );
    }

    const { data: designation, error } = await supabase
      .from("designations")
      .insert({
        designation_key: designation_key.toLowerCase().replace(/\s+/g, "_"),
        display_name: display_name,
        description: description || null,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { message: `Failed to create designation: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ designation }, { status: 201 });
  } catch (error) {
    console.error("Error creating designation:", error);
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Failed to create designation" },
      { status: 500 }
    );
  }
}
