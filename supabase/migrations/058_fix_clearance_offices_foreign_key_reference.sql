-- Fix clearance_offices foreign key to reference users.ismis_id instead of staff_users.ismis_id
-- The code inserts ismis_id values from the users table, so the constraint must reference users

-- Clean up existing clearance_offices data: set staff_ismis_id to NULL if the user doesn't exist in users table
UPDATE clearance_offices 
SET staff_ismis_id = NULL 
WHERE staff_ismis_id IS NOT NULL 
AND NOT EXISTS (
  SELECT 1 FROM users WHERE users.ismis_id = clearance_offices.staff_ismis_id
);

-- Drop the old foreign key constraint that references staff_users
ALTER TABLE clearance_offices 
DROP CONSTRAINT IF EXISTS clearance_offices_staff_ismis_id_fkey;

-- Add the new foreign key constraint referencing users table
ALTER TABLE clearance_offices 
ADD CONSTRAINT clearance_offices_staff_ismis_id_fkey 
FOREIGN KEY (staff_ismis_id) REFERENCES users (ismis_id) ON DELETE SET NULL;
