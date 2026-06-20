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
    const { title } = body;

    if (!title || !title.trim()) {
      return NextResponse.json(
        { message: "Postgraduate education title is required" },
        { status: 400 }
      );
    }

    // Check if title already exists
    const { data: existing } = await supabase
      .from("postgraduate_education_titles")
      .select("id")
      .eq("title", title.trim())
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { message: "Postgraduate education title with this name already exists" },
        { status: 400 }
      );
    }

    const { data: postgraduateEducationTitle, error } = await supabase
      .from("postgraduate_education_titles")
      .insert({
        title: title.trim(),
      })
      .select()
      .single();

    if (error || !postgraduateEducationTitle) {
      return NextResponse.json(
        { message: `Failed to create postgraduate education title: ${error?.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ postgraduateEducationTitle }, { status: 201 });
  } catch (error) {
    console.error("Error creating postgraduate education title:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}
