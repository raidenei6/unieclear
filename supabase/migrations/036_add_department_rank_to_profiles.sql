-- Add department and rank columns to profiles table
-- This allows tracking department and rank for staff users

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS department_id BIGINT REFERENCES departments (department_id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS rank TEXT;

CREATE INDEX IF NOT EXISTS idx_profiles_department ON profiles (department_id);
