-- Enable pgcrypto extension for password hashing (if not already enabled)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Create executive_board table for storing organization executive board members
CREATE TABLE IF NOT EXISTS executive_board (
  board_member_id BIGSERIAL PRIMARY KEY,
  organization_id BIGINT NOT NULL REFERENCES organizations(organization_id) ON DELETE CASCADE,
  position TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  middle_name TEXT,
  email TEXT NOT NULL,
  ismis_id TEXT NOT NULL,
  password TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT executive_board_org_position_unique UNIQUE (organization_id, position)
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_executive_board_organization ON executive_board(organization_id);
CREATE INDEX IF NOT EXISTS idx_executive_board_is_active ON executive_board(is_active);

-- Enable RLS
ALTER TABLE executive_board ENABLE ROW LEVEL SECURITY;

-- Office sub-users can view executive board for their organization
CREATE POLICY "Office sub-users can view executive board for their org"
  ON executive_board FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM office_sub_users
      WHERE office_sub_users.sub_user_id::text = (
        SELECT (payload->>'subUserId')::text 
        FROM (SELECT current_setting('request.jwt.claims', true)::json as payload) as claims
      )
      AND office_sub_users.organization_id = executive_board.organization_id
    )
  );

-- Office sub-users can insert executive board for their organization
CREATE POLICY "Office sub-users can create executive board for their org"
  ON executive_board FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM office_sub_users
      WHERE office_sub_users.sub_user_id::text = (
        SELECT (payload->>'subUserId')::text 
        FROM (SELECT current_setting('request.jwt.claims', true)::json as payload) as claims
      )
      AND office_sub_users.organization_id = executive_board.organization_id
    )
  );

-- Office sub-users can update executive board for their organization
CREATE POLICY "Office sub-users can update executive board for their org"
  ON executive_board FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM office_sub_users
      WHERE office_sub_users.sub_user_id::text = (
        SELECT (payload->>'subUserId')::text 
        FROM (SELECT current_setting('request.jwt.claims', true)::json as payload) as claims
      )
      AND office_sub_users.organization_id = executive_board.organization_id
    )
  );

-- Office sub-users can delete executive board for their organization
CREATE POLICY "Office sub-users can delete executive board for their org"
  ON executive_board FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM office_sub_users
      WHERE office_sub_users.sub_user_id::text = (
        SELECT (payload->>'subUserId')::text 
        FROM (SELECT current_setting('request.jwt.claims', true)::json as payload) as claims
      )
      AND office_sub_users.organization_id = executive_board.organization_id
    )
  );

-- Super admins can manage all executive board
CREATE POLICY "Super admins can manage all executive board"
  ON executive_board FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'super_admin'
    )
  );

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION update_executive_board_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_executive_board_updated_at ON executive_board;
CREATE TRIGGER tr_executive_board_updated_at
  BEFORE UPDATE ON executive_board
  FOR EACH ROW
  EXECUTE FUNCTION update_executive_board_updated_at();
