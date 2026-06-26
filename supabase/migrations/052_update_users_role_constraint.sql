-- Update or remove check constraint on users.role to allow all valid role values
-- The users.role column should allow all valid role strings including designation keys

DO $$
BEGIN
  -- Drop existing check constraint if it exists
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'users_role_check'
    AND conrelid = 'users'::regclass
  ) THEN
    ALTER TABLE users DROP CONSTRAINT users_role_check;
    RAISE NOTICE 'Dropped users_role_check constraint';
  END IF;
  
  -- Add new check constraint with all valid roles including designation keys
  ALTER TABLE users 
  ADD CONSTRAINT users_role_check 
  CHECK (role IN (
    'super_admin', 'admin', 'student', 'office', 'registrar', 
    'staff', 'sds_admin', 'sao_admin', 'guard', 'accreditation_admin', 
    'mis_director', 'alumni_director', 'pio', 'paragon', 
    'research_director', 'extension', 'innovation',
    'head', 'director', 'assistant', 'coordinator', 'supervisor',
    'faculty', 'program_chair', 'dean', 'vice_president', 'president'
  ));
  
  RAISE NOTICE 'Added updated users_role_check constraint with designation keys';
END $$;
