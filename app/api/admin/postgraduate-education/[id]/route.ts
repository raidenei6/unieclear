import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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

    // Check if title already exists (excluding current record)
    const { data: existing } = await supabase
      .from("postgraduate_education_titles")
      .select("id")
      .eq("title", title.trim())
      .neq("id", parseInt(id))
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { message: "Postgraduate education title with this name already exists" },
        { status: 400 }
      );
    }

    const { data: postgraduateEducationTitle, error } = await supabase
      .from("postgraduate_education_titles")
      .update({
        title: title.trim(),
      })
      .eq("id", parseInt(id))
      .select()
      .single();

    if (error || !postgraduateEducationTitle) {
      return NextResponse.json(
        { message: `Failed to update postgraduate education title: ${error?.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ postgraduateEducationTitle }, { status: 200 });
  } catch (error) {
    console.error("Error updating postgraduate education title:", error);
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
    const { id } = await params;
    const supabase = createAdminClient();
    if (!supabase) {
      return NextResponse.json(
        { message: "Supabase admin client is not configured." },
        { status: 500 }
      );
    }

    const { error } = await supabase
      .from("postgraduate_education_titles")
      .delete()
      .eq("id", parseInt(id));

    if (error) {
      return NextResponse.json(
        { message: `Failed to delete postgraduate education title: ${error?.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ message: "Postgraduate education title deleted successfully" }, { status: 200 });
  } catch (error) {
    console.error("Error deleting postgraduate education title:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}
