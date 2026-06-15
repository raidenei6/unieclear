import { NextRequest, NextResponse } from 'next/server';
import { createMagicLink, buildMagicLinkUrl } from '@/lib/magic-link';
import { sendMagicLinkEmail } from '@/lib/email-sender';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { schoolId, email } = body;

    if (!schoolId || !email) {
      return NextResponse.json(
        { error: 'School ID and email are required' },
        { status: 400 }
      );
    }

    // Verify that the student exists with this school ID and email
    const supabase = createAdminClient();
    if (!supabase) {
      return NextResponse.json(
        { error: 'Supabase admin client is not configured' },
        { status: 500 }
      );
    }

    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('school_id, email, first_name, last_name')
      .eq('school_id', parseInt(schoolId, 10))
      .eq('email', email)
      .single();

    if (studentError || !student) {
      return NextResponse.json(
        { error: 'Student not found with the provided school ID and email' },
        { status: 404 }
      );
    }

    // Generate magic link
    const token = await createMagicLink(schoolId, email);
    const magicLink = buildMagicLinkUrl(token);

    // Send email
    const studentName = [student.first_name, student.last_name]
      .filter(Boolean)
      .join(' ')
      .trim();
    await sendMagicLinkEmail(email, schoolId, magicLink, studentName);

    return NextResponse.json({
      success: true,
      message: 'Magic link sent successfully',
    });
  } catch (error) {
    console.error('Error sending magic link:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to send magic link' },
      { status: 500 }
    );
  }
}
