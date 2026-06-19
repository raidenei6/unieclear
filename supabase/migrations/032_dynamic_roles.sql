-- Dynamic user roles management
-- Allows admins to create custom user roles instead of using hardcoded enum

-- Create user_roles table
CREATE TABLE IF NOT EXISTS user_roles (
  role_id BIGSERIAL PRIMARY KEY,
  role_name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Insert default user roles
INSERT INTO user_roles (role_name, display_name, description) VALUES
  ('office', 'Office Staff', 'Office staff members'),
  ('registrar', 'Registrar', 'Registrar staff members'),
  ('sds_admin', 'SDS Admin', 'Student Development Services administrators'),
  ('sao_admin', 'SAO Admin', 'Student Affairs Office administrators'),
  ('guard', 'Guard', 'Security guard staff'),
  ('accreditation_admin', 'Accreditation Admin', 'Accreditation office administrators'),
  ('mis_director', 'MIS Director', 'Management Information Systems director'),
  ('alumni_director', 'Alumni Director', 'Alumni office director'),
  ('pio', 'PIO', 'Public Information Office staff'),
  ('paragon', 'Paragon', 'Paragon staff'),
  ('research_director', 'Research Director', 'Research office director'),
  ('extension', 'Extension', 'Extension services staff'),
  ('innovation', 'Innovation', 'Innovation and technology staff')
ON CONFLICT (role_name) DO NOTHING;

-- Update staff_users table to use TEXT for role instead of enum
-- First, add the new column as TEXT temporarily
ALTER TABLE staff_users
  ADD COLUMN IF NOT EXISTS role_name TEXT;

-- Migrate existing data from enum to text
UPDATE staff_users
  SET role_name = role::text
  WHERE role_name IS NULL;

-- Drop the old enum column
ALTER TABLE staff_users
  DROP COLUMN IF EXISTS role;

-- Rename the new column to role
ALTER TABLE staff_users
  RENAME COLUMN role_name TO role;

-- Update the role check constraint
ALTER TABLE staff_users
  DROP CONSTRAINT IF EXISTS staff_users_role_check;

-- Update profiles table to use TEXT for role instead of enum
-- First, add the new column as TEXT temporarily
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS role_name TEXT;

-- Migrate existing data from enum to text
UPDATE profiles
  SET role_name = role::text
  WHERE role_name IS NULL;

-- Drop all policies that depend on the profiles.role column before dropping it
DROP POLICY IF EXISTS profiles_select_own ON profiles;
DROP POLICY IF EXISTS super_admins_all ON super_admins;
DROP POLICY IF EXISTS campus_admins_super ON campus_admins;
DROP POLICY IF EXISTS staff_admin_campus ON staff_users;
DROP POLICY IF EXISTS staff_read_self ON staff_users;
DROP POLICY IF EXISTS clearances_campus ON clearances;
DROP POLICY IF EXISTS clearances_registrar_manage ON clearances;
DROP POLICY IF EXISTS hold_select_admin ON held_students;
DROP POLICY IF EXISTS clear_select_admin ON cleared_students;
DROP POLICY IF EXISTS roster_period_insert_admin ON student_roster_periods;
DROP POLICY IF EXISTS roster_period_select_admin ON student_roster_periods;
DROP POLICY IF EXISTS roster_period_update_admin ON student_roster_periods;
DROP POLICY IF EXISTS roster_period_delete_admin ON student_roster_periods;
DROP POLICY IF EXISTS roster_member_insert_admin ON student_roster_members;
DROP POLICY IF EXISTS roster_member_select_admin ON student_roster_members;
DROP POLICY IF EXISTS roster_member_delete_admin ON student_roster_members;
DROP POLICY IF EXISTS "Admins can view all systems" ON systems;
DROP POLICY IF EXISTS "Admins can insert systems" ON systems;
DROP POLICY IF EXISTS "Admins can update systems" ON systems;
DROP POLICY IF EXISTS "Admins can delete systems" ON systems;
DROP POLICY IF EXISTS "Admins can view all system access" ON system_access;
DROP POLICY IF EXISTS "Admins can insert system access" ON system_access;
DROP POLICY IF EXISTS "Admins can update system access" ON system_access;
DROP POLICY IF EXISTS "Admins can delete system access" ON system_access;

-- Drop the old enum column
ALTER TABLE profiles
  DROP COLUMN IF EXISTS role;

-- Rename the new column to role
ALTER TABLE profiles
  RENAME COLUMN role_name TO role;

-- Drop the old enum type
DROP TYPE IF EXISTS app_role;

-- Update RLS policies that used app_role enum to use TEXT comparison
-- Drop and recreate policies that depend on the enum type

DROP POLICY IF EXISTS profiles_select_own ON profiles;
CREATE POLICY profiles_select_own ON profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS super_admins_all ON super_admins;
CREATE POLICY super_admins_all ON super_admins
  FOR ALL TO service_role
  USING (true);

DROP POLICY IF EXISTS campus_admins_super ON campus_admins;
CREATE POLICY campus_admins_super ON campus_admins
  FOR ALL TO service_role
  USING (true);

DROP POLICY IF EXISTS staff_admin_campus ON staff_users;
CREATE POLICY staff_admin_campus ON staff_users
  FOR ALL TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
    OR (SELECT role FROM profiles WHERE id = auth.uid()) = 'super_admin'
    OR ismis_id::text = (SELECT login_id FROM profiles WHERE id = auth.uid())
    AND campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
  );

DROP POLICY IF EXISTS staff_read_self ON staff_users;
CREATE POLICY staff_read_self ON staff_users
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid());

DROP POLICY IF EXISTS clearances_campus ON clearances;
CREATE POLICY clearances_campus ON clearances
  FOR ALL TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
    AND campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
  );

DROP POLICY IF EXISTS clearances_registrar_manage ON clearances;
CREATE POLICY clearances_registrar_manage ON clearances
  FOR ALL TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'registrar'
    AND campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
  );

DROP POLICY IF EXISTS hold_select_admin ON held_students;
CREATE POLICY hold_select_admin ON held_students
  FOR SELECT TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
  );

DROP POLICY IF EXISTS clear_select_admin ON cleared_students;
CREATE POLICY clear_select_admin ON cleared_students
  FOR SELECT TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
  );

DROP POLICY IF EXISTS roster_period_insert_admin ON student_roster_periods;
CREATE POLICY roster_period_insert_admin ON student_roster_periods
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
  );

DROP POLICY IF EXISTS roster_period_select_admin ON student_roster_periods;
CREATE POLICY roster_period_select_admin ON student_roster_periods
  FOR SELECT TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
  );

DROP POLICY IF EXISTS roster_period_update_admin ON student_roster_periods;
CREATE POLICY roster_period_update_admin ON student_roster_periods
  FOR UPDATE TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
  );

DROP POLICY IF EXISTS roster_period_delete_admin ON student_roster_periods;
CREATE POLICY roster_period_delete_admin ON student_roster_periods
  FOR DELETE TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
  );

DROP POLICY IF EXISTS roster_member_insert_admin ON student_roster_members;
CREATE POLICY roster_member_insert_admin ON student_roster_members
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
  );

DROP POLICY IF EXISTS roster_member_select_admin ON student_roster_members;
CREATE POLICY roster_member_select_admin ON student_roster_members
  FOR SELECT TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
  );

DROP POLICY IF EXISTS roster_member_delete_admin ON student_roster_members;
CREATE POLICY roster_member_delete_admin ON student_roster_members
  FOR DELETE TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
  );

DROP POLICY IF EXISTS "Admins can view all systems" ON systems;
CREATE POLICY "Admins can view all systems" ON systems
  FOR SELECT TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
  );

DROP POLICY IF EXISTS "Admins can insert systems" ON systems;
CREATE POLICY "Admins can insert systems" ON systems
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
  );

DROP POLICY IF EXISTS "Admins can update systems" ON systems;
CREATE POLICY "Admins can update systems" ON systems
  FOR UPDATE TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
  );

DROP POLICY IF EXISTS "Admins can delete systems" ON systems;
CREATE POLICY "Admins can delete systems" ON systems
  FOR DELETE TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
  );

DROP POLICY IF EXISTS "Admins can view all system access" ON system_access;
CREATE POLICY "Admins can view all system access" ON system_access
  FOR SELECT TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
  );

DROP POLICY IF EXISTS "Admins can insert system access" ON system_access;
CREATE POLICY "Admins can insert system access" ON system_access
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
  );

DROP POLICY IF EXISTS "Admins can update system access" ON system_access;
CREATE POLICY "Admins can update system access" ON system_access
  FOR UPDATE TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
  );

DROP POLICY IF EXISTS "Admins can delete system access" ON system_access;
CREATE POLICY "Admins can delete system access" ON system_access
  FOR DELETE TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
  );

-- RLS policies for user_roles
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_roles_select_authenticated ON user_roles;
CREATE POLICY user_roles_select_authenticated ON user_roles
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS user_roles_insert_service ON user_roles;
CREATE POLICY user_roles_insert_service ON user_roles
  FOR INSERT TO service_role
  WITH CHECK (true);

DROP POLICY IF EXISTS user_roles_update_service ON user_roles;
CREATE POLICY user_roles_update_service ON user_roles
  FOR UPDATE TO service_role
  WITH CHECK (true);

DROP POLICY IF EXISTS user_roles_delete_service ON user_roles;
CREATE POLICY user_roles_delete_service ON user_roles
  FOR DELETE TO service_role
  USING (true);
