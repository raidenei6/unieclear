-- Create user_roles junction table for many-to-many relationship between users and roles
-- This allows a user to have multiple roles (e.g., both Office Staff and MIS Sub Admin)

-- Drop table if it exists with old schema (to fix migration issues)
DROP TABLE IF EXISTS user_roles CASCADE;

CREATE TABLE user_roles (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, role)
);

-- Create index for better query performance
CREATE INDEX idx_user_roles_user ON user_roles(user_id);
CREATE INDEX idx_user_roles_role ON user_roles(role);

-- Enable RLS
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;

-- RLS policies: Campus admins can manage user roles for their campus users
CREATE POLICY "Campus admins can view user roles for their campus"
  ON user_roles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN campus_admins ca ON ca.campus_id = p.campus_id
      WHERE p.id = user_roles.user_id AND ca.c_admin_id = auth.uid()::text
    )
  );

CREATE POLICY "Campus admins can insert user roles for their campus"
  ON user_roles FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN campus_admins ca ON ca.campus_id = p.campus_id
      WHERE p.id = user_roles.user_id AND ca.c_admin_id = auth.uid()::text
    )
  );

CREATE POLICY "Campus admins can update user roles for their campus"
  ON user_roles FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN campus_admins ca ON ca.campus_id = p.campus_id
      WHERE p.id = user_roles.user_id AND ca.c_admin_id = auth.uid()::text
    )
  );

CREATE POLICY "Campus admins can delete user roles for their campus"
  ON user_roles FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN campus_admins ca ON ca.campus_id = p.campus_id
      WHERE p.id = user_roles.user_id AND ca.c_admin_id = auth.uid()::text
    )
  );

-- Super admins can manage all user roles
CREATE POLICY "Super admins can view all user roles"
  ON user_roles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can insert user roles"
  ON user_roles FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can update user roles"
  ON user_roles FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can delete user roles"
  ON user_roles FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

-- Migrate existing single role from profiles to user_roles
INSERT INTO user_roles (user_id, role)
SELECT id, role
FROM profiles
WHERE role IS NOT NULL
ON CONFLICT (user_id, role) DO NOTHING;

-- Note: We keep the role column in profiles table for backward compatibility
-- and as a primary role for auth purposes, but user_roles will be the source of truth
-- for role-based access control going forward
