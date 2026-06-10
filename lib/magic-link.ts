import { createAdminClient } from './supabase/admin';
import crypto from 'crypto';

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
    return null;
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
