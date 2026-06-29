-- Enable pgcrypto extension for password hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Create office_sub_users table for storing office sub-user data
-- This table stores sub-users created by office staff, separate from main users table
CREATE TABLE IF NOT EXISTS office_sub_users (
  sub_user_id BIGSERIAL PRIMARY KEY,
  campus_id SMALLINT NOT NULL,
  office_key TEXT NOT NULL,
  organization_id BIGINT REFERENCES organizations(organization_id) ON DELETE SET NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  middle_name TEXT,
  email TEXT NOT NULL,
  ismis_id TEXT NOT NULL,
  password TEXT NOT NULL,
  designation_id BIGINT REFERENCES designations(designation_id),
  is_countersigner BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT office_sub_users_campus_office_ismis_unique UNIQUE (campus_id, office_key, ismis_id)
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_office_sub_users_campus_office ON office_sub_users(campus_id, office_key);
CREATE INDEX IF NOT EXISTS idx_office_sub_users_organization ON office_sub_users(organization_id);
CREATE INDEX IF NOT EXISTS idx_office_sub_users_is_active ON office_sub_users(is_active);

-- Enable RLS
ALTER TABLE office_sub_users ENABLE ROW LEVEL SECURITY;

-- Office users can view sub-users for their own campus and office
DROP POLICY IF EXISTS "Office users can view sub-users for their office" ON office_sub_users;
CREATE POLICY "Office users can view sub-users for their office"
  ON office_sub_users FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'office'
      AND profiles.campus_id = office_sub_users.campus_id
      AND profiles.office = office_sub_users.office_key
    )
  );

-- Office users can insert sub-users for their own campus and office
DROP POLICY IF EXISTS "Office users can create sub-users for their office" ON office_sub_users;
CREATE POLICY "Office users can create sub-users for their office"
  ON office_sub_users FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'office'
      AND profiles.campus_id = office_sub_users.campus_id
      AND profiles.office = office_sub_users.office_key
    )
  );

-- Office users can update sub-users for their own campus and office
DROP POLICY IF EXISTS "Office users can update sub-users for their office" ON office_sub_users;
CREATE POLICY "Office users can update sub-users for their office"
  ON office_sub_users FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'office'
      AND profiles.campus_id = office_sub_users.campus_id
      AND profiles.office = office_sub_users.office_key
    )
  );

-- Office users can delete sub-users for their own campus and office
DROP POLICY IF EXISTS "Office users can delete sub-users for their office" ON office_sub_users;
CREATE POLICY "Office users can delete sub-users for their office"
  ON office_sub_users FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'office'
      AND profiles.campus_id = office_sub_users.campus_id
      AND profiles.office = office_sub_users.office_key
    )
  );

-- Super admins can manage all sub-users
DROP POLICY IF EXISTS "Super admins can manage all sub-users" ON office_sub_users;
CREATE POLICY "Super admins can manage all sub-users"
  ON office_sub_users FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'super_admin'
    )
  );

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION update_office_sub_users_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_office_sub_users_updated_at ON office_sub_users;
CREATE TRIGGER tr_office_sub_users_updated_at
  BEFORE UPDATE ON office_sub_users
  FOR EACH ROW
  EXECUTE FUNCTION update_office_sub_users_updated_at();
