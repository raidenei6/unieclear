-- Add middle_name column to staff_users table
ALTER TABLE staff_users 
ADD COLUMN IF NOT EXISTS middle_name TEXT;
