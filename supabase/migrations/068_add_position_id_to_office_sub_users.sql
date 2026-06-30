-- Add position_id column to office_sub_users table for student_government office
-- This column will be used instead of designation_id for student government sub-users

ALTER TABLE office_sub_users
ADD COLUMN IF NOT EXISTS position_id BIGINT REFERENCES positions(position_id) ON DELETE SET NULL;

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_office_sub_users_position ON office_sub_users(position_id);
