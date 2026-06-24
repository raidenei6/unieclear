-- Update clearance_offices foreign key to reference users table instead of staff_users
-- This is needed because we migrated from staff_users to users table

-- First, add unique constraint on users.ismis_id (required for foreign key)
-- Use IF NOT EXISTS to handle case where constraint already exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_ismis_id_unique'
  ) THEN
    ALTER TABLE users ADD CONSTRAINT users_ismis_id_unique UNIQUE (ismis_id);
  END IF;
END $$;

-- Clean up existing clearance_offices data: set staff_ismis_id to NULL if the user doesn't exist in users table
UPDATE clearance_offices 
SET staff_ismis_id = NULL 
WHERE staff_ismis_id IS NOT NULL 
AND NOT EXISTS (
  SELECT 1 FROM users WHERE users.ismis_id = clearance_offices.staff_ismis_id
);

-- Drop the old foreign key constraint
ALTER TABLE clearance_offices 
DROP CONSTRAINT IF EXISTS clearance_offices_staff_ismis_id_fkey;

-- Add the new foreign key constraint referencing users table
ALTER TABLE clearance_offices 
ADD CONSTRAINT clearance_offices_staff_ismis_id_fkey 
FOREIGN KEY (staff_ismis_id) REFERENCES users (ismis_id) ON DELETE SET NULL;
