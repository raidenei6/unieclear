-- Add organizations table for campus-level organizations
-- This allows admins to add/update/delete organizations like YTAB

CREATE TABLE IF NOT EXISTS organizations (
  organization_id BIGSERIAL PRIMARY KEY,
  campus_id SMALLINT NOT NULL REFERENCES campuses (id) ON DELETE CASCADE,
  organization_code TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campus_id, organization_code)
);

CREATE INDEX IF NOT EXISTS idx_organizations_campus ON organizations (campus_id, sort_order);

-- Enable RLS
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;

-- Policy: Admins can manage organizations
CREATE POLICY "Admins can manage organizations"
  ON organizations
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM profiles p
      JOIN campus_admins ca ON ca.auth_user_id = p.id
      WHERE p.id = auth.uid()
    )
  );

-- Policy: Authenticated users can read organizations
CREATE POLICY "Authenticated users can read organizations"
  ON organizations
  FOR SELECT
  TO authenticated
  USING (true);

-- Updated at trigger
CREATE OR REPLACE FUNCTION update_organizations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_organizations_updated_at ON organizations;
CREATE TRIGGER tr_organizations_updated_at
  BEFORE UPDATE ON organizations
  FOR EACH ROW
  EXECUTE FUNCTION update_organizations_updated_at();
