-- Dynamic clearance types management
-- Allows admins to create custom clearance types instead of using hardcoded enum

-- Create clearance_types table
CREATE TABLE IF NOT EXISTS clearance_types (
  type_id BIGSERIAL PRIMARY KEY,
  type_name TEXT NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Insert default clearance types
INSERT INTO clearance_types (type_name, description) VALUES
  ('internal', 'Internal clearance for regular students'),
  ('graduating', 'Clearance for graduating students'),
  ('non_graduating', 'Clearance for non-graduating students')
ON CONFLICT (type_name) DO NOTHING;

-- Update clearances table to reference clearance_types
-- First, add the new column as TEXT temporarily
ALTER TABLE clearances
  ADD COLUMN IF NOT EXISTS clearance_type_name TEXT;

-- Migrate existing data from enum to text
UPDATE clearances
  SET clearance_type_name = clearance_type::text
  WHERE clearance_type_name IS NULL;

-- Drop the old enum column
ALTER TABLE clearances
  DROP COLUMN IF EXISTS clearance_type;

-- Rename the new column to clearance_type
ALTER TABLE clearances
  RENAME COLUMN clearance_type_name TO clearance_type;

-- Add foreign key constraint
ALTER TABLE clearances
  ADD CONSTRAINT clearances_clearance_type_fkey
  FOREIGN KEY (clearance_type) REFERENCES clearance_types(type_name) ON DELETE RESTRICT;

-- Update clearance_type_offices table to reference clearance_types
ALTER TABLE clearance_type_offices
  ADD COLUMN IF NOT EXISTS clearance_type_name TEXT;

-- Migrate existing data
UPDATE clearance_type_offices
  SET clearance_type_name = clearance_type::text
  WHERE clearance_type_name IS NULL;

-- Drop old enum column
ALTER TABLE clearance_type_offices
  DROP COLUMN IF EXISTS clearance_type;

-- Rename column
ALTER TABLE clearance_type_offices
  RENAME COLUMN clearance_type_name TO clearance_type;

-- Add foreign key constraint
ALTER TABLE clearance_type_offices
  ADD CONSTRAINT ct_offices_clearance_type_fkey
  FOREIGN KEY (clearance_type) REFERENCES clearance_types(type_name) ON DELETE RESTRICT;

-- Drop the old enum type
DROP TYPE IF EXISTS clearance_type;

-- Update unique constraint on clearances
ALTER TABLE clearances
  DROP CONSTRAINT IF EXISTS clearances_campus_period_type_key;

ALTER TABLE clearances
  ADD CONSTRAINT clearances_campus_period_type_key
  UNIQUE (campus_id, school_year, semester, clearance_type);

-- RLS policies
ALTER TABLE clearance_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY clearance_types_select_authenticated ON clearance_types
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY clearance_types_insert_service ON clearance_types
  FOR INSERT TO service_role
  WITH CHECK (true);

CREATE POLICY clearance_types_update_service ON clearance_types
  FOR UPDATE TO service_role
  WITH CHECK (true);

CREATE POLICY clearance_types_delete_service ON clearance_types
  FOR DELETE TO service_role
  USING (true);
