-- Debug Super Admin Login Issue
-- Run this in Supabase SQL Editor to check the current state

-- Check if super_admins table exists and its structure
SELECT 
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'super_admins'
ORDER BY ordinal_position;

-- Check current super admins in the table
SELECT * FROM super_admins;

-- Check if the table uses admin_id or s_admin_id as primary key
SELECT 
  constraint_name,
  column_name
FROM information_schema.key_column_usage
WHERE table_name = 'super_admins';

-- Test bcrypt comparison (this should return true if password matches)
SELECT 
  email,
  password,
  CASE 
    WHEN password = '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW' 
    THEN 'Hash matches bisu123'
    ELSE 'Hash does not match bisu123'
  END as hash_check
FROM super_admins
WHERE email IN ('superadmin@bisu.edu.ph', 'superadmin2@bisu.edu.ph');

-- Check if status is 'active'
SELECT 
  admin_id,
  email,
  status,
  CASE 
    WHEN status = 'active' THEN 'Status is active'
    ELSE 'Status is NOT active'
  END as status_check
FROM super_admins
WHERE email IN ('superadmin@bisu.edu.ph', 'superadmin2@bisu.edu.ph');
