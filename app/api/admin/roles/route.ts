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
    const { role_key, display_name, description } = body;

    if (!role_key || !display_name) {
      return NextResponse.json(
        { message: "Role key and display name are required" },
        { status: 400 }
      );
    }

    const { data: role, error } = await supabase
      .from("roles")
      .insert({
        role_key: role_key.toLowerCase().replace(/\s+/g, "_"),
        display_name: display_name,
        description: description || null,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { message: `Failed to create role: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ role }, { status: 201 });
  } catch (error) {
    console.error("Error creating role:", error);
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Failed to create role" },
      { status: 500 }
    );
  }
}
