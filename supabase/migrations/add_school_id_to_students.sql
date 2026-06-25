-- Add school_id column to students table if missing
-- Run this in Supabase SQL Editor

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'students' 
    AND column_name = 'school_id'
  ) THEN
    -- Add school_id column
    ALTER TABLE students ADD COLUMN school_id BIGINT;
    
    -- Check if there's an existing id column and its data type
    IF EXISTS (
      SELECT 1 
      FROM information_schema.columns 
      WHERE table_name = 'students' 
      AND column_name = 'id'
      AND data_type = 'bigint'
    ) THEN
      -- Copy id values to school_id only if id is BIGINT
      UPDATE students SET school_id = id::BIGINT WHERE school_id IS NULL;
    END IF;
    
    -- If id is UUID, we can't copy it to school_id
    -- You'll need to populate school_id with actual school IDs separately
    
    RAISE NOTICE 'Added school_id column to students table';
  ELSE
    RAISE NOTICE 'school_id column already exists in students table';
  END IF;
END $$;

-- Check the current structure
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'students'
ORDER BY ordinal_position;
