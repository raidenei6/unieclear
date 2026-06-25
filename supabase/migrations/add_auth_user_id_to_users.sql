-- Add auth_user_id column to users table
-- Run this in Supabase SQL Editor

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'users' 
    AND column_name = 'auth_user_id'
  ) THEN
    -- Add auth_user_id column
    ALTER TABLE users ADD COLUMN auth_user_id UUID UNIQUE;
    
    RAISE NOTICE 'Added auth_user_id column to users table';
  ELSE
    RAISE NOTICE 'auth_user_id column already exists in users table';
  END IF;
END $$;

-- Verify the column was added
SELECT 
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'users' 
AND column_name = 'auth_user_id';
