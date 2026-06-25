-- Debug Users Table Structure
-- Run this in Supabase SQL Editor

-- Check if users table exists
SELECT table_name 
FROM information_schema.tables 
WHERE table_name = 'users';

-- Check users table structure if it exists
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'users'
ORDER BY ordinal_position;

-- Check if auth_user_id column exists in users table
SELECT 
  column_name,
  data_type
FROM information_schema.columns
WHERE table_name = 'users' 
AND column_name = 'auth_user_id';
