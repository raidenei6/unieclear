-- Add auth_user_id column to students table
-- Run this in Supabase SQL Editor

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'students' 
    AND column_name = 'auth_user_id'
  ) THEN
    -- Add auth_user_id column
    ALTER TABLE students ADD COLUMN auth_user_id UUID UNIQUE;
    
    RAISE NOTICE 'Added auth_user_id column to students table';
  ELSE
    RAISE NOTICE 'auth_user_id column already exists in students table';
  END IF;
END $$;

-- Verify the column was added
SELECT 
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'students' 
AND column_name = 'auth_user_id';
