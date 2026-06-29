-- Create executive_board_requirements table
-- This allows Executive Board to post requirements that will be displayed to students

CREATE TABLE IF NOT EXISTS executive_board_requirements (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  created_by UUID REFERENCES users(auth_user_id),
  is_active BOOLEAN DEFAULT TRUE,
  organization_id INTEGER REFERENCES organizations(organization_id)
);

-- Add index for active requirements
CREATE INDEX IF NOT EXISTS idx_executive_board_requirements_active 
ON executive_board_requirements(is_active) 
WHERE is_active = TRUE;

-- Add index for organization
CREATE INDEX IF NOT EXISTS idx_executive_board_requirements_organization 
ON executive_board_requirements(organization_id);

-- Add RLS policies
ALTER TABLE executive_board_requirements ENABLE ROW LEVEL SECURITY;

-- Allow executive board members to create requirements
CREATE POLICY executive_board_can_create_requirements ON executive_board_requirements
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM executive_board eb
      JOIN users u ON u.auth_user_id = auth.uid()
      WHERE LOWER(eb.position) IN ('president', 'adviser for org')
      AND eb.organization_id IN (
        SELECT organization_id 
        FROM organizations 
        WHERE organization_code = 'YTAB'
      )
      AND u.is_active = true
    )
  );

-- Allow executive board members to update requirements
CREATE POLICY executive_board_can_update_requirements ON executive_board_requirements
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM executive_board eb
      JOIN users u ON u.auth_user_id = auth.uid()
      WHERE LOWER(eb.position) IN ('president', 'adviser for org')
      AND eb.organization_id IN (
        SELECT organization_id 
        FROM organizations 
        WHERE organization_code = 'YTAB'
      )
      AND u.is_active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM executive_board eb
      JOIN users u ON u.auth_user_id = auth.uid()
      WHERE LOWER(eb.position) IN ('president', 'adviser for org')
      AND eb.organization_id IN (
        SELECT organization_id 
        FROM organizations 
        WHERE organization_code = 'YTAB'
      )
      AND u.is_active = true
    )
  );

-- Allow executive board members to delete requirements
CREATE POLICY executive_board_can_delete_requirements ON executive_board_requirements
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM executive_board eb
      JOIN users u ON u.auth_user_id = auth.uid()
      WHERE LOWER(eb.position) IN ('president', 'adviser for org')
      AND eb.organization_id IN (
        SELECT organization_id 
        FROM organizations 
        WHERE organization_code = 'YTAB'
      )
      AND u.is_active = true
    )
  );

-- Allow students to view active requirements
CREATE POLICY students_can_view_requirements ON executive_board_requirements
  FOR SELECT
  TO authenticated
  USING (
    is_active = TRUE
  );

-- Allow executive board members to view all requirements
CREATE POLICY executive_board_can_view_all_requirements ON executive_board_requirements
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM executive_board eb
      JOIN users u ON u.auth_user_id = auth.uid()
      WHERE LOWER(eb.position) IN ('president', 'adviser for org')
      AND eb.organization_id IN (
        SELECT organization_id 
        FROM organizations 
        WHERE organization_code = 'YTAB'
      )
      AND u.is_active = true
    )
  );

-- Add trigger to update updated_at
CREATE OR REPLACE FUNCTION update_executive_board_requirements_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_executive_board_requirements_updated_at
  BEFORE UPDATE ON executive_board_requirements
  FOR EACH ROW
  EXECUTE FUNCTION update_executive_board_requirements_updated_at();
