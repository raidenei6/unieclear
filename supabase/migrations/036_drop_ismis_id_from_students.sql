-- Drop ismis_id column from students table
-- ismis_id belongs to staff_users/users tables, not students
-- Students use school_id as their primary key

DO $$
BEGIN
  -- Check if ismis_id column exists in students table
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'students' 
    AND column_name = 'ismis_id' 
    AND table_schema = 'public'
  ) THEN
    -- Drop the column
    ALTER TABLE students DROP COLUMN ismis_id;
    
    RAISE NOTICE 'Dropped ismis_id column from students table (should not exist)';
  END IF;
END $$;
