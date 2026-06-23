-- Create designations table for job titles (Head, Director, Staff, etc.)
-- This replaces the multi-role checkbox system with single designation selection

CREATE TABLE IF NOT EXISTS designations (
  designation_id BIGSERIAL PRIMARY KEY,
  designation_key TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_designations_key ON designations(designation_key);
CREATE INDEX IF NOT EXISTS idx_designations_active ON designations(is_active);

-- Enable RLS
ALTER TABLE designations ENABLE ROW LEVEL SECURITY;

-- Super admins can manage all designations
CREATE POLICY "Super admins can view all designations"
  ON designations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can insert designations"
  ON designations FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can update designations"
  ON designations FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

CREATE POLICY "Super admins can delete designations"
  ON designations FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

-- Campus admins can view designations (read-only)
CREATE POLICY "Campus admins can view designations"
  ON designations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM campus_admins
      WHERE c_admin_id = auth.uid()::text
    )
  );

-- Insert default designations
INSERT INTO designations (designation_key, display_name, description, sort_order) VALUES
  ('head', 'Head', 'Head of office/department', 1),
  ('director', 'Director', 'Director of office/department', 2),
  ('staff', 'Staff', 'Regular staff member', 3),
  ('assistant', 'Assistant', 'Assistant staff', 4),
  ('coordinator', 'Coordinator', 'Coordinator', 5),
  ('supervisor', 'Supervisor', 'Supervisor', 6)
ON CONFLICT (designation_key) DO NOTHING;

-- Add designation_id to staff_users table
ALTER TABLE staff_users 
ADD COLUMN IF NOT EXISTS designation_id BIGINT REFERENCES designations(designation_id);

-- Add designation_id to profiles table for easier querying
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS designation_id BIGINT REFERENCES designations(designation_id);
