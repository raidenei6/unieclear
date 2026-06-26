-- Fix invalid role values in users table (numbers instead of role names)
-- Convert numeric role values to appropriate role names based on context

DO $$
BEGIN
  -- Fix role values that are numbers - these should be converted to actual roles
  -- Since we don't know the original intent, set them to 'office' as a safe default
  -- for staff users (not students)
  UPDATE users SET role = 'office' WHERE role = '1';
  UPDATE users SET role = 'office' WHERE role = '2';
  UPDATE users SET role = 'office' WHERE role = '8';
  
  RAISE NOTICE 'Fixed invalid numeric role values in users table';
END $$;

-- Backfill designation_id for users who have it NULL
-- Use a default designation based on their role
DO $$
BEGIN
  UPDATE users 
  SET designation_id = (
    SELECT designation_id 
    FROM designations 
    WHERE designation_key = 'staff' 
    LIMIT 1
  )
  WHERE designation_id IS NULL 
  AND role IN ('office', 'staff', 'guard', 'pio', 'paragon', 'sds_admin', 'sao_admin', 'accreditation_admin', 'mis_director', 'alumni_director', 'research_director', 'extension', 'innovation');
  
  RAISE NOTICE 'Backfilled designation_id for users with NULL values';
END $$;
