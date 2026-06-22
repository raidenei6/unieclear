-- Create roles table for dynamic role management
-- This allows admins to manage role definitions instead of having them hardcoded

-- Drop table if it exists with old schema (to fix migration issues)
DROP TABLE IF EXISTS roles CASCADE;

CREATE TABLE roles (
  role_id BIGSERIAL PRIMARY KEY,
  role_key TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create index for better query performance
CREATE INDEX idx_roles_key ON roles(role_key);
CREATE INDEX idx_roles_active ON roles(is_active);

-- Enable RLS
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;

-- Super admins can manage all roles
CREATE POLICY "Super admins can view all roles"
  ON roles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can insert roles"
  ON roles FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can update roles"
  ON roles FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can delete roles"
  ON roles FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

-- Campus admins can view roles (read-only)
CREATE POLICY "Campus admins can view roles"
  ON roles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM campus_admins
      WHERE c_admin_id = auth.uid()::text
    )
  );

-- Insert default roles from ROLE_LABELS
INSERT INTO roles (role_key, display_name, description, sort_order) VALUES
  ('student', 'Student', 'Regular student users', 1),
  ('office', 'Office Staff', 'Office staff members', 2),
  ('registrar', 'Registrar', 'Registrar office staff', 3),
  ('admin', 'Campus Admin', 'Campus administrators', 4),
  ('super_admin', 'Super Admin', 'System super administrators', 5),
  ('sds_admin', 'SDS Admin', 'Student Development Services administrators', 6),
  ('sao_admin', 'SAO Admin', 'Student Affairs Office administrators', 7),
  ('guard', 'Guard', 'Security guards', 8),
  ('accreditation_admin', 'Accreditation Admin', 'Accreditation office administrators', 9),
  ('mis_director', 'MIS Director', 'Management Information Systems director', 10),
  ('alumni_director', 'Alumni Director', 'Alumni office director', 11),
  ('pio', 'PIO', 'Public Information Office staff', 12),
  ('paragon', 'Paragon', 'Paragon system administrators', 13),
  ('research_director', 'Research Director', 'Research office director', 14),
  ('extension', 'Extension', 'Extension office staff', 15),
  ('innovation', 'Innovation', 'Innovation office staff', 16);
