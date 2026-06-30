-- Remove the users_role_check constraint since it's redundant
-- The foreign key constraint users_role_fkey already enforces that role must exist in designations
-- This check constraint was causing issues with auto-generated designation keys like 'cashier'

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'users_role_check'
    AND conrelid = 'users'::regclass
  ) THEN
    ALTER TABLE users DROP CONSTRAINT users_role_check;
    RAISE NOTICE 'Dropped users_role_check constraint (redundant with foreign key)';
  END IF;
END $$;
