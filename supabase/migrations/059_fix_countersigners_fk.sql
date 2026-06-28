-- Fix foreign key constraint in office_countersigners table
-- The table was created with a reference to staff_users but should reference users

-- Drop the existing foreign key constraint
ALTER TABLE office_countersigners DROP CONSTRAINT IF EXISTS office_countersigners_staff_ismis_id_fkey;

-- Add the correct foreign key constraint referencing users table
ALTER TABLE office_countersigners 
  ADD CONSTRAINT office_countersigners_staff_ismis_id_fkey 
  FOREIGN KEY (staff_ismis_id) REFERENCES users (ismis_id) ON DELETE CASCADE;
