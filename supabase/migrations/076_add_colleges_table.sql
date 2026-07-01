-- Add colleges table for college management
CREATE TABLE IF NOT EXISTS colleges (
  id BIGSERIAL PRIMARY KEY,
  campus_id SMALLINT NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  college_key TEXT NOT NULL,
  title TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campus_id, college_key)
);

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_colleges_campus 
  ON colleges(campus_id);

CREATE INDEX IF NOT EXISTS idx_colleges_active 
  ON colleges(campus_id, is_active) WHERE is_active = true;

-- Add updated_at trigger
CREATE TRIGGER tr_colleges_updated_at
  BEFORE UPDATE ON colleges 
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Enable RLS on colleges
ALTER TABLE colleges ENABLE ROW LEVEL SECURITY;

-- Policy: Super admins can read/write all
CREATE POLICY "Super admins can view all colleges"
  ON colleges
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN auth.users au ON au.id = p.id
      WHERE p.id = auth.uid() AND p.role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can insert colleges"
  ON colleges
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN auth.users au ON au.id = p.id
      WHERE p.id = auth.uid() AND p.role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can update colleges"
  ON colleges
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN auth.users au ON au.id = p.id
      WHERE p.id = auth.uid() AND p.role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can delete colleges"
  ON colleges
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN auth.users au ON au.id = p.id
      WHERE p.id = auth.uid() AND p.role = 'super_admin'
    )
  );

-- Policy: Campus admins can read/write their campus colleges
CREATE POLICY "Campus admins can view their campus colleges"
  ON colleges
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN campus_admins ca ON ca.auth_user_id = p.id
      WHERE p.id = auth.uid() AND ca.campus_id = colleges.campus_id
    )
  );

CREATE POLICY "Campus admins can insert their campus colleges"
  ON colleges
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN campus_admins ca ON ca.auth_user_id = p.id
      WHERE p.id = auth.uid() AND ca.campus_id = colleges.campus_id
    )
  );

CREATE POLICY "Campus admins can update their campus colleges"
  ON colleges
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN campus_admins ca ON ca.auth_user_id = p.id
      WHERE p.id = auth.uid() AND ca.campus_id = colleges.campus_id
    )
  );

CREATE POLICY "Campus admins can delete their campus colleges"
  ON colleges
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN campus_admins ca ON ca.auth_user_id = p.id
      WHERE p.id = auth.uid() AND ca.campus_id = colleges.campus_id
    )
  );

-- Policy: Registrars can read their campus colleges
CREATE POLICY "Registrars can view their campus colleges"
  ON colleges
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() 
        AND p.role = 'registrar' 
        AND p.campus_id = colleges.campus_id
    )
  );
