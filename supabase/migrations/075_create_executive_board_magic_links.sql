-- Executive Board Magic Links table for auto-login
CREATE TABLE IF NOT EXISTS executive_board_magic_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_member_id BIGINT NOT NULL REFERENCES executive_board(board_member_id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create index for token lookups
CREATE INDEX IF NOT EXISTS idx_executive_board_magic_links_token ON executive_board_magic_links(token);
CREATE INDEX IF NOT EXISTS idx_executive_board_magic_links_board_member_id ON executive_board_magic_links(board_member_id);
CREATE INDEX IF NOT EXISTS idx_executive_board_magic_links_expires_at ON executive_board_magic_links(expires_at);
