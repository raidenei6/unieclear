-- Remove any check constraint on user_roles.role that validates against app_role enum
-- user_roles.role should be TEXT to allow any role string, not restricted to app_role enum

DO $$
BEGIN
  -- Drop check constraint if it exists
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'user_roles_role_check'
    AND conrelid = 'user_roles'::regclass
  ) THEN
    ALTER TABLE user_roles DROP CONSTRAINT user_roles_role_check;
    RAISE NOTICE 'Dropped user_roles_role_check constraint';
  END IF;
END $$;
