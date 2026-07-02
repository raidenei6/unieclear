-- Remove designation_id column from office_sub_users table
-- This is no longer needed as we use position_id instead

-- Drop the foreign key constraint first
ALTER TABLE office_sub_users DROP CONSTRAINT IF EXISTS office_sub_users_designation_id_fkey;

-- Drop the column
ALTER TABLE office_sub_users DROP COLUMN IF EXISTS designation_id;
