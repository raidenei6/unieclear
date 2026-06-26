-- Add missing columns to students table
-- Run this in Supabase SQL Editor

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'students' 
    AND column_name = 'middle_name'
  ) THEN
    ALTER TABLE students ADD COLUMN middle_name TEXT;
    RAISE NOTICE 'Added middle_name column to students table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'students' 
    AND column_name = 'sex'
  ) THEN
    ALTER TABLE students ADD COLUMN sex TEXT;
    RAISE NOTICE 'Added sex column to students table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'students' 
    AND column_name = 'dob'
  ) THEN
    ALTER TABLE students ADD COLUMN dob DATE;
    RAISE NOTICE 'Added dob column to students table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'students' 
    AND column_name = 'year_level'
  ) THEN
    ALTER TABLE students ADD COLUMN year_level TEXT;
    RAISE NOTICE 'Added year_level column to students table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'students' 
    AND column_name = 'address'
  ) THEN
    ALTER TABLE students ADD COLUMN address TEXT;
    RAISE NOTICE 'Added address column to students table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'students' 
    AND column_name = 'status'
  ) THEN
    ALTER TABLE students ADD COLUMN status TEXT DEFAULT 'active';
    RAISE NOTICE 'Added status column to students table';
  END IF;

  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'students' 
    AND column_name = 'roster_period_id'
  ) THEN
    ALTER TABLE students ADD COLUMN roster_period_id BIGINT;
    RAISE NOTICE 'Added roster_period_id column to students table';
  END IF;
END $$;

-- Verify the columns were added
SELECT 
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'students' 
AND column_name IN ('middle_name', 'sex', 'dob', 'year_level', 'address', 'status', 'roster_period_id');
