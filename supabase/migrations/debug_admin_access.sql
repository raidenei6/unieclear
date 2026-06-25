-- Debug Admin Access Issue
-- Run this in Supabase SQL Editor

-- Check the admin that was created
SELECT * FROM campus_admins ORDER BY created_at DESC LIMIT 5;

-- Check if they have system_access grant
SELECT 
  ca.c_admin_id,
  ca.email,
  ca.campus_id,
  sa.system_name,
  sa.access_level
FROM campus_admins ca
LEFT JOIN system_access sa ON ca.c_admin_id::text = sa.user_id::text
WHERE sa.system_name = 'uecs'
ORDER BY ca.created_at DESC;

-- Check all system_access grants
SELECT * FROM system_access WHERE system_name = 'uecs';
