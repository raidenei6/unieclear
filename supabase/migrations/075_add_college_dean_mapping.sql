-- Add college_dean_assignments table to map deans to colleges
CREATE TABLE IF NOT EXISTS college_dean_assignments (
  id BIGSERIAL PRIMARY KEY,
  campus_id SMALLINT NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  college TEXT NOT NULL,
  dean_ismis_id BIGINT NOT NULL REFERENCES users(ismis_id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campus_id, college)
);

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_college_dean_assignments_campus_college 
  ON college_dean_assignments(campus_id, college);

CREATE INDEX IF NOT EXISTS idx_college_dean_assignments_dean 
  ON college_dean_assignments(dean_ismis_id);

-- Add updated_at trigger
CREATE TRIGGER tr_college_dean_assignments_updated_at
  BEFORE UPDATE ON college_dean_assignments 
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Add college column to clearance_offices to track which college a dean role is for
ALTER TABLE clearance_offices 
ADD COLUMN IF NOT EXISTS college TEXT;

-- Add comment to document the new column
COMMENT ON COLUMN clearance_offices.college IS 'For dean roles, specifies which college this dean assignment is for. NULL for non-dean roles.';

-- Enable RLS on college_dean_assignments
ALTER TABLE college_dean_assignments ENABLE ROW LEVEL SECURITY;

-- Policy: Super admins can read/write all
CREATE POLICY "Super admins can view all college dean assignments"
  ON college_dean_assignments
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN auth.users au ON au.id = p.id
      WHERE p.id = auth.uid() AND p.role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can insert college dean assignments"
  ON college_dean_assignments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN auth.users au ON au.id = p.id
      WHERE p.id = auth.uid() AND p.role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can update college dean assignments"
  ON college_dean_assignments
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN auth.users au ON au.id = p.id
      WHERE p.id = auth.uid() AND p.role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can delete college dean assignments"
  ON college_dean_assignments
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN auth.users au ON au.id = p.id
      WHERE p.id = auth.uid() AND p.role = 'super_admin'
    )
  );

-- Policy: Campus admins can read/write their campus assignments
CREATE POLICY "Campus admins can view their campus college dean assignments"
  ON college_dean_assignments
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN campus_admins ca ON ca.auth_user_id = p.id
      WHERE p.id = auth.uid() AND ca.campus_id = college_dean_assignments.campus_id
    )
  );

CREATE POLICY "Campus admins can insert their campus college dean assignments"
  ON college_dean_assignments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN campus_admins ca ON ca.auth_user_id = p.id
      WHERE p.id = auth.uid() AND ca.campus_id = college_dean_assignments.campus_id
    )
  );

CREATE POLICY "Campus admins can update their campus college dean assignments"
  ON college_dean_assignments
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN campus_admins ca ON ca.auth_user_id = p.id
      WHERE p.id = auth.uid() AND ca.campus_id = college_dean_assignments.campus_id
    )
  );

CREATE POLICY "Campus admins can delete their campus college dean assignments"
  ON college_dean_assignments
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN campus_admins ca ON ca.auth_user_id = p.id
      WHERE p.id = auth.uid() AND ca.campus_id = college_dean_assignments.campus_id
    )
  );

-- Policy: Registrars can read their campus assignments
CREATE POLICY "Registrars can view their campus college dean assignments"
  ON college_dean_assignments
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() 
        AND p.role = 'registrar' 
        AND p.campus_id = college_dean_assignments.campus_id
    )
  );
