import { createAdminClient } from './supabase/admin';
import { CAMPUS_ID_BY_NAME } from './constants';
import crypto from 'crypto';

export type MagicLinkRow = {
  id: string;
  schoolId: string;
  studentName: string;
  email: string;
  token: string;
  url: string;
  status: 'active' | 'used' | 'expired';
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
};

export type ExecutiveBoardMagicLinkRow = {
  id: string;
  boardMemberId: number;
  email: string;
  token: string;
  url: string;
  status: 'active' | 'used' | 'expired';
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
};

export async function generateMagicLinkToken(): Promise<string> {
  return crypto.randomBytes(32).toString('hex');
}

export async function createMagicLink(
  schoolId: string,
  email: string
): Promise<string> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error('Supabase admin client is not configured.');
  }

  const token = await generateMagicLinkToken();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now

  const { error } = await supabase.from('magic_links').insert({
    school_id: parseInt(schoolId, 10),
    token,
    email,
    expires_at: expiresAt.toISOString(),
  });

  if (error) {
    throw new Error(`Failed to create magic link: ${error.message}`);
  }

  return token;
}

export async function verifyMagicLink(token: string): Promise<{
  schoolId: string;
  email: string;
  expired?: boolean;
} | null> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error('Supabase admin client is not configured.');
  }

  const { data, error } = await supabase
    .from('magic_links')
    .select('school_id, email, expires_at, used_at')
    .eq('token', token)
    .single();

  if (error || !data) {
    return null;
  }

  // Check if link is expired
  if (new Date(data.expires_at) < new Date()) {
    return {
      schoolId: String(data.school_id),
      email: data.email,
      expired: true,
    };
  }

  // The link is reusable until it expires (it grants a read-only clearance
  // view, so a student can return to it within the validity window). We record
  // the first-use timestamp for auditing but do NOT reject already-used links.
  if (!data.used_at) {
    await supabase
      .from('magic_links')
      .update({ used_at: new Date().toISOString() })
      .eq('token', token);
  }

  return {
    schoolId: String(data.school_id),
    email: data.email,
  };
}

export function buildMagicLinkUrl(token: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  return `${baseUrl}/magic-link?token=${token}`;
}

export function buildExecutiveBoardMagicLinkUrl(token: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  return `${baseUrl}/api/executive-board/magic-link?token=${token}`;
}

export async function createExecutiveBoardMagicLink(
  boardMemberId: number,
  email: string
): Promise<string> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error('Supabase admin client is not configured.');
  }

  const token = await generateMagicLinkToken();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now

  const { error } = await supabase.from('executive_board_magic_links').insert({
    board_member_id: boardMemberId,
    token,
    email,
    expires_at: expiresAt.toISOString(),
  });

  if (error) {
    throw new Error(`Failed to create executive board magic link: ${error.message}`);
  }

  return token;
}

export async function verifyExecutiveBoardMagicLink(token: string): Promise<{
  boardMemberId: number;
  email: string;
  expired?: boolean;
} | null> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error('Supabase admin client is not configured.');
  }

  const { data, error } = await supabase
    .from('executive_board_magic_links')
    .select('board_member_id, email, expires_at, used_at')
    .eq('token', token)
    .single();

  if (error || !data) {
    return null;
  }

  // Check if link is expired
  if (new Date(data.expires_at) < new Date()) {
    return {
      boardMemberId: data.board_member_id,
      email: data.email,
      expired: true,
    };
  }

  // Mark as used
  if (!data.used_at) {
    await supabase
      .from('executive_board_magic_links')
      .update({ used_at: new Date().toISOString() })
      .eq('token', token);
  }

  return {
    boardMemberId: data.board_member_id,
    email: data.email,
  };
}

/**
 * Lists magic links for a campus. Scoped by joining to the students table on
 * school_id (magic_links has no campus column of its own), so an admin only
 * sees links for students at their own campus.
 */
export async function listMagicLinks(campus: string): Promise<MagicLinkRow[]> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error('Supabase admin client is not configured.');
  }

  const campusId = CAMPUS_ID_BY_NAME[campus];
  if (!campusId) {
    throw new Error(`Campus "${campus}" not found.`);
  }

  // Use manual join instead of relationship syntax to avoid schema cache issues
  const { data: students, error: studentsError } = await supabase
    .from('students')
    .select('school_id, first_name, last_name')
    .eq('campus_id', campusId);

  if (studentsError) {
    throw new Error(`Failed to fetch students: ${studentsError.message}`);
  }

  const studentMap = new Map(
    (students ?? []).map((s) => [s.school_id, s])
  );

  const { data, error } = await supabase
    .from('magic_links')
    .select('id, school_id, token, email, expires_at, used_at, created_at')
    .in('school_id', Array.from(studentMap.keys()))
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to list magic links: ${error.message}`);
  }

  const now = Date.now();
  return (data ?? []).map((row: any) => {
    const expired = new Date(row.expires_at).getTime() < now;
    const status: MagicLinkRow['status'] = expired
      ? 'expired'
      : row.used_at
        ? 'used'
        : 'active';
    const student = studentMap.get(row.school_id);
    return {
      id: String(row.id),
      schoolId: String(row.school_id),
      studentName: `${student?.first_name ?? ''} ${student?.last_name ?? ''}`.trim() || '—',
      email: row.email,
      token: row.token,
      url: buildMagicLinkUrl(row.token),
      status,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      usedAt: row.used_at ?? null,
    };
  });
}

/** Deletes one magic link, but only if it belongs to a student at this campus. */
export async function deleteMagicLink(id: string, campus: string): Promise<void> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error('Supabase admin client is not configured.');
  }

  const campusId = CAMPUS_ID_BY_NAME[campus];
  if (!campusId) {
    throw new Error(`Campus "${campus}" not found.`);
  }

  // Verify the link belongs to a student at this campus before deleting.
  const { data: link, error: lookupError } = await supabase
    .from('magic_links')
    .select('id, school_id')
    .eq('id', id)
    .maybeSingle();

  if (lookupError) {
    throw new Error(`Failed to find magic link: ${lookupError.message}`);
  }
  if (!link) {
    throw new Error('Magic link not found.');
  }

  // Verify the student belongs to this campus
  const { data: student, error: studentError } = await supabase
    .from('students')
    .select('campus_id')
    .eq('school_id', link.school_id)
    .maybeSingle();

  if (studentError) {
    throw new Error(`Failed to verify student campus: ${studentError.message}`);
  }
  if (!student || student.campus_id !== campusId) {
    throw new Error('Magic link not found for your campus.');
  }

  const { error } = await supabase.from('magic_links').delete().eq('id', id);
  if (error) {
    throw new Error(`Failed to delete magic link: ${error.message}`);
  }
}

/** Deletes every magic link for students at this campus. Returns the count. */
export async function clearMagicLinks(campus: string): Promise<number> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error('Supabase admin client is not configured.');
  }

  const campusId = CAMPUS_ID_BY_NAME[campus];
  if (!campusId) {
    throw new Error(`Campus "${campus}" not found.`);
  }

  // magic_links has no campus column, so resolve this campus's school_ids first.
  const { data: students, error: studentsError } = await supabase
    .from('students')
    .select('school_id')
    .eq('campus_id', campusId);

  if (studentsError) {
    throw new Error(`Failed to resolve campus students: ${studentsError.message}`);
  }

  const schoolIds = (students ?? []).map((s) => s.school_id);
  if (schoolIds.length === 0) {
    return 0;
  }

  const { data: deleted, error } = await supabase
    .from('magic_links')
    .delete()
    .in('school_id', schoolIds)
    .select('id');

  if (error) {
    throw new Error(`Failed to clear magic links: ${error.message}`);
  }

  return deleted?.length ?? 0;
}

// Office Sub-User Magic Links
export async function createOfficeSubUserMagicLink(subUserId: number, email: string): Promise<string> {
  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error('Supabase admin client is not configured.');
  }

  const expiresAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000); // 3 days

  // Retry logic for token generation (in case of collision)
  let token: string = '';
  let attempts = 0;
  const maxAttempts = 5;

  while (attempts < maxAttempts) {
    token = await generateMagicLinkToken();
    const { error } = await supabase
      .from("office_sub_user_magic_links")
      .insert({
        sub_user_id: subUserId,
        token,
        email,
        expires_at: expiresAt.toISOString(),
      });

    if (!error) {
      return token;
    }

    // If error is not a duplicate key error, throw it
    if (!error.message.includes('duplicate key')) {
      throw new Error(`Failed to create magic link: ${error.message}`);
    }

    attempts++;
  }

  throw new Error('Failed to create magic link after multiple attempts due to token collision');
}

export function buildOfficeSubUserMagicLinkUrl(token: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  return `${baseUrl}/api/office-signatory/magic-link?token=${token}`;
}

export async function verifyOfficeSubUserMagicLink(token: string): Promise<{ subUserId: number; expired: boolean } | null> {
  const supabase = createAdminClient();
  if (!supabase) {
    return null;
  }

  const { data: magicLink, error } = await supabase
    .from("office_sub_user_magic_links")
    .select("*")
    .eq("token", token)
    .single();

  if (error || !magicLink) {
    return null;
  }

  // Check if expired
  if (new Date(magicLink.expires_at) < new Date()) {
    return { subUserId: magicLink.sub_user_id, expired: true };
  }

  // Mark as used
  await supabase
    .from("office_sub_user_magic_links")
    .update({ used_at: new Date().toISOString() })
    .eq("token", token);

  return { subUserId: magicLink.sub_user_id, expired: false };
}
