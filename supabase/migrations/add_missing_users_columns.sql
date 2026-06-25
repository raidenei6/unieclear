-- Add missing columns to users table for user creation
-- Run this in Supabase SQL Editor

DO $$
BEGIN
  -- Add columns that might be missing for user creation
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'users' 
    AND column_name = 'username'
  ) THEN
    ALTER TABLE users ADD COLUMN username TEXT;
    RAISE NOTICE 'Added username column to users table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'users' 
    AND column_name = 'first_name'
  ) THEN
    ALTER TABLE users ADD COLUMN first_name TEXT;
    RAISE NOTICE 'Added first_name column to users table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'users' 
    AND column_name = 'middle_name'
  ) THEN
    ALTER TABLE users ADD COLUMN middle_name TEXT;
    RAISE NOTICE 'Added middle_name column to users table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'users' 
    AND column_name = 'last_name'
  ) THEN
    ALTER TABLE users ADD COLUMN last_name TEXT;
    RAISE NOTICE 'Added last_name column to users table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'users' 
    AND column_name = 'contact_number'
  ) THEN
    ALTER TABLE users ADD COLUMN contact_number TEXT;
    RAISE NOTICE 'Added contact_number column to users table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'users' 
    AND column_name = 'is_active'
  ) THEN
    ALTER TABLE users ADD COLUMN is_active BOOLEAN DEFAULT true;
    RAISE NOTICE 'Added is_active column to users table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'users' 
    AND column_name = 'ismis_id'
  ) THEN
    ALTER TABLE users ADD COLUMN ismis_id INTEGER;
    RAISE NOTICE 'Added ismis_id column to users table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'users' 
    AND column_name = 'rei_sub_department'
  ) THEN
    ALTER TABLE users ADD COLUMN rei_sub_department TEXT;
    RAISE NOTICE 'Added rei_sub_department column to users table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'users' 
    AND column_name = 'systems'
  ) THEN
    ALTER TABLE users ADD COLUMN systems TEXT[];
    RAISE NOTICE 'Added systems column to users table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'users' 
    AND column_name = 'campus_id'
  ) THEN
    ALTER TABLE users ADD COLUMN campus_id SMALLINT;
    RAISE NOTICE 'Added campus_id column to users table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'users' 
    AND column_name = 'department_id'
  ) THEN
    ALTER TABLE users ADD COLUMN department_id BIGINT;
    RAISE NOTICE 'Added department_id column to users table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'users' 
    AND column_name = 'designation_id'
  ) THEN
    ALTER TABLE users ADD COLUMN designation_id BIGINT;
    RAISE NOTICE 'Added designation_id column to users table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'users' 
    AND column_name = 'postgraduate_education_id'
  ) THEN
    ALTER TABLE users ADD COLUMN postgraduate_education_id INTEGER;
    RAISE NOTICE 'Added postgraduate_education_id column to users table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'users' 
    AND column_name = 'office'
  ) THEN
    ALTER TABLE users ADD COLUMN office TEXT;
    RAISE NOTICE 'Added office column to users table';
  END IF;
END $$;

-- Verify the columns were added
SELECT 
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'users' 
AND column_name IN ('username', 'first_name', 'middle_name', 'last_name', 'contact_number', 'is_active', 'ismis_id', 'rei_sub_department', 'systems', 'campus_id', 'department_id', 'designation_id', 'postgraduate_education_id', 'office');
