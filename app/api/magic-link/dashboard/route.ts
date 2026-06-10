import { NextRequest, NextResponse } from 'next/server';
import { verifyMagicLink } from '@/lib/magic-link';
import { createAdminClient } from '@/lib/supabase/admin';
import { CAMPUS_NAME_BY_ID } from '@/lib/constants';
import { getStudentClearanceDirect } from '@/lib/supabase/queries';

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
        { error: 'Invalid or expired magic link' },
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

    // Check if student has an account (profile)
    let profile;
    if (student.auth_user_id) {
      const { data: existingProfile, error: profileError } = await adminSupabase
        .from('profiles')
        .select('*')
        .eq('id', student.auth_user_id)
        .maybeSingle();
      
      if (!profileError && existingProfile) {
        profile = existingProfile;
      }
    }

    // If no profile exists, create one
    if (!profile) {
      const crypto = await import('crypto');
      const authUserId = crypto.randomUUID();

      const { ROLES } = await import('@/lib/constants');
      const { error: profileError } = await adminSupabase
        .from('profiles')
        .insert({
          id: authUserId,
          login_id: verification.schoolId,
          role: ROLES.STUDENT,
          campus_id: student.campus_id,
        });

      if (profileError) {
        return NextResponse.json(
          { error: 'Failed to create account' },
          { status: 500 }
        );
      }

      // Update student with auth_user_id
      await adminSupabase
        .from('students')
        .update({ auth_user_id: authUserId, has_account: true })
        .eq('school_id', schoolIdNum);

      profile = { id: authUserId, login_id: verification.schoolId, role: ROLES.STUDENT, campus_id: student.campus_id };
    }

    // Get student clearance data
    const campus = CAMPUS_NAME_BY_ID[student.campus_id] ?? 'Unknown';
    const data = await getStudentClearanceDirect(profile.id, campus);

    return NextResponse.json(data);
  } catch (error) {
    console.error('Magic link dashboard error:', error);
    return NextResponse.json(
      { error: 'Failed to load dashboard data' },
      { status: 500 }
    );
  }
}
