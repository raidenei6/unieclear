-- Office Sub-User Magic Links table for auto-login
CREATE TABLE IF NOT EXISTS office_sub_user_magic_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sub_user_id BIGINT NOT NULL REFERENCES office_sub_users(sub_user_id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create index for token lookups
CREATE INDEX IF NOT EXISTS idx_office_sub_user_magic_links_token ON office_sub_user_magic_links(token);
CREATE INDEX IF NOT EXISTS idx_office_sub_user_magic_links_sub_user_id ON office_sub_user_magic_links(sub_user_id);
CREATE INDEX IF NOT EXISTS idx_office_sub_user_magic_links_expires_at ON office_sub_user_magic_links(expires_at);
