-- Debug Students Table Structure
-- Run this in Supabase SQL Editor

-- Check students table structure
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'students'
ORDER BY ordinal_position;

-- Check if auth_user_id column exists
SELECT 
  column_name,
  data_type
FROM information_schema.columns
WHERE table_name = 'students' 
AND column_name = 'auth_user_id';

-- Check sample data
SELECT * FROM students LIMIT 5;
