-- Magic links table for student account activation
-- Stores 30-day expiring login links

CREATE TABLE magic_links (
  id            BIGSERIAL PRIMARY KEY,
  token         TEXT NOT NULL UNIQUE,
  school_id     BIGINT NOT NULL REFERENCES students (school_id) ON DELETE CASCADE,
  email         TEXT NOT NULL,
  expires_at    TIMESTAMPTZ NOT NULL,
  used_at       TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT magic_links_not_expired CHECK (expires_at > now() OR used_at IS NOT NULL)
);

CREATE INDEX idx_magic_links_token ON magic_links (token);
CREATE INDEX idx_magic_links_school_id ON magic_links (school_id);
CREATE INDEX idx_magic_links_expires ON magic_links (expires_at);
