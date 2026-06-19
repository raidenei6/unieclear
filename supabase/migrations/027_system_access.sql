-- Add system_access table to track which systems a user can access
-- This allows users to have access to multiple systems (e-clearance, UMCS, MIS, Alumni, ARMS, SVMS, REIP)

CREATE TYPE system_name AS ENUM (
  'ais',
  'svms',
  'mis',
  'afrms',
  'ucms',
  'reip',
  'uecs'
);

CREATE TABLE system_access (
  id BIGSERIAL PRIMARY KEY,
  user_type TEXT NOT NULL, -- 'staff' or 'student'
  user_id BIGINT NOT NULL, -- ismis_id for staff, school_id for students
  system system_name NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_type, user_id, system)
);

CREATE INDEX idx_system_access_user ON system_access (user_type, user_id);
CREATE INDEX idx_system_access_system ON system_access (system);

-- Enable RLS
ALTER TABLE system_access ENABLE ROW LEVEL SECURITY;

-- Policy: Admins can manage system access
CREATE POLICY "Admins can manage system access"
  ON system_access
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM profiles p
      JOIN campus_admins ca ON ca.auth_user_id = p.id
      WHERE p.id = auth.uid()
    )
  );

-- Policy: Users can read their own system access
CREATE POLICY "Users can read own system access"
  ON system_access
  FOR SELECT
  USING (
    auth.uid() IN (
      SELECT auth_user_id FROM staff_users WHERE ismis_id = system_access.user_id
      UNION
      SELECT auth_user_id FROM students WHERE school_id = system_access.user_id
    )
  );
