-- Add auth_user_id column to super_admins table
-- Run this in Supabase SQL Editor
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'super_admins' 
    AND column_name = 'auth_user_id'
  ) THEN
    ALTER TABLE super_admins ADD COLUMN auth_user_id UUID UNIQUE;
  END IF;
END $$;

-- IMPORTANT: Auth users must be created via Supabase Dashboard or CLI
-- SQL Editor doesn't have permissions to insert into auth.users

-- Option 1: Use Supabase Dashboard
-- 1. Go to Authentication > Users
-- 2. Click "Add user" for each super admin
-- 3. Email: superadmin@bisu.edu.ph, Password: (set your own)
-- 4. Email: superadmin2@bisu.edu.ph, Password: (set your own)
-- 5. In user metadata, add: {"login_id": "SADMIN-10001", "role": "super_admin", "full_name": "James Ryan Lopez"}

-- Option 2: Use Supabase CLI
-- supabase auth create-user --email superadmin@bisu.edu.ph --password <password> --data '{"login_id": "SADMIN-10001", "role": "super_admin", "full_name": "James Ryan Lopez"}'
-- supabase auth create-user --email superadmin2@bisu.edu.ph --password <password> --data '{"login_id": "SADMIN-10002", "role": "super_admin", "full_name": "James Ryan Lopez"}'

-- After creating auth users, run this to link them:
UPDATE super_admins
SET auth_user_id = (SELECT id FROM auth.users WHERE email = 'superadmin@bisu.edu.ph')
WHERE admin_id = 'SADMIN-10001';

UPDATE super_admins
SET auth_user_id = (SELECT id FROM auth.users WHERE email = 'superadmin2@bisu.edu.ph')
WHERE admin_id = 'SADMIN-10002';

-- Create profiles (in case trigger doesn't fire)
INSERT INTO profiles (id, login_id, role, campus_id, full_name, status, created_at, updated_at)
SELECT 
  au.id,
  (au.raw_user_meta_data->>'login_id'),
  (au.raw_user_meta_data->>'role')::app_role,
  NULL, -- super_admins don't have campus_id
  (au.raw_user_meta_data->>'full_name'),
  'active',
  NOW(),
  NOW()
FROM auth.users au
WHERE au.email IN ('superadmin@bisu.edu.ph', 'superadmin2@bisu.edu.ph')
AND NOT EXISTS (SELECT 1 FROM profiles WHERE id = au.id);

-- Verify the setup
SELECT 
  sa.admin_id,
  sa.auth_user_id,
  au.email,
  au.raw_user_meta_data,
  p.login_id,
  p.role,
  p.full_name
FROM super_admins sa
LEFT JOIN auth.users au ON sa.auth_user_id = au.id
LEFT JOIN profiles p ON sa.auth_user_id = p.id
WHERE sa.admin_id IN ('SADMIN-10001', 'SADMIN-10002');
