import { NextRequest, NextResponse } from 'next/server';
import { verifyMagicLink } from '@/lib/magic-link';
import { createAdminClient } from '@/lib/supabase/admin';
import { CAMPUS_NAME_BY_ID, ROLES, DEV_SESSION_COOKIE } from '@/lib/constants';
import { cookies } from 'next/headers';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { token } = body;

    if (!token) {
      return NextResponse.json(
        { error: 'Token is required' },
        { status: 400 }
      );
    }

    // Verify the magic link
    const verification = await verifyMagicLink(token);

    if (!verification) {
      return NextResponse.json(
        { error: 'Invalid magic link' },
        { status: 400 }
      );
    }

    if (verification.expired) {
      return NextResponse.json(
        { error: 'Magic link has expired', expired: true },
        { status: 400 }
      );
    }

    // Use admin client to get student info
    const adminSupabase = createAdminClient();
    
    if (!adminSupabase) {
      return NextResponse.json(
        { error: 'Failed to initialize authentication' },
        { status: 500 }
      );
    }

    // Get student from roster
    const schoolIdNum = parseInt(verification.schoolId, 10);
    const { data: student, error: studentError } = await adminSupabase
      .from('students')
      .select('school_id, first_name, last_name, campus_id, auth_user_id')
      .eq('school_id', schoolIdNum)
      .eq('email', verification.email)
      .eq('status', 'active')
      .maybeSingle();

    if (studentError || !student) {
      return NextResponse.json(
        { error: 'Student not found' },
        { status: 404 }
      );
    }

    // Magic-link login is a lightweight, read-only session: the student views
    // their clearance without a full account. We deliberately do NOT create a
    // Supabase auth user or a profiles row here — profiles.id is FK-bound to
    // auth.users, and creating auth users runs the handle_new_user trigger,
    // which is brittle. Instead we issue a custom session keyed on the school
    // ID; getStudentClearanceDirect resolves the student directly from it.
    const sessionData = {
      uid: verification.schoolId,
      userId: verification.schoolId,
      role: ROLES.STUDENT,
      campus: CAMPUS_NAME_BY_ID[student.campus_id] ?? 'Unknown',
      name: `${student.first_name} ${student.last_name}`,
      email: verification.email,
      magicLinkToken: token,
      magicLinkExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24 hours from now
    };

    // Set the session cookie
    const cookieStore = await cookies();
    cookieStore.set(DEV_SESSION_COOKIE, JSON.stringify(sessionData), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 1 week
    });

    return NextResponse.json({
      success: true,
      message: 'Authentication successful',
    });
  } catch (error) {
    console.error('Magic link verification error:', error);
    return NextResponse.json(
      { error: 'Failed to verify magic link' },
      { status: 500 }
    );
  }
}
