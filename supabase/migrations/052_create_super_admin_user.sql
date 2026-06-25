-- Create Super Admin Users in Supabase Auth
-- This migration creates super admin users for the E-Clearance System

-- Super Admin #1: SADMIN-10001, superadmin@bisu.edu.ph, James Ryan Lopez
INSERT INTO super_admins (
  s_admin_id,
  auth_user_id,
  created_at
) VALUES (
  'SADMIN-10001',
  NULL, -- Will be updated after auth user creation
  '2026-06-25 07:18:20.999651+00'
);

-- Super Admin #2: SADMIN-10002, [EMAIL], [FULL NAME]
INSERT INTO super_admins (
  s_admin_id,
  auth_user_id,
  created_at
) VALUES (
  'SADMIN-10002',
  NULL, -- Will be updated after auth user creation
  NOW()
);

-- Note: Auth users must be created via Supabase Dashboard or CLI:
-- supabase auth create-user --email superadmin@bisu.edu.ph --password <password> --data '{"login_id": "SADMIN-10001", "role": "super_admin", "full_name": "James Ryan Lopez"}'
-- supabase auth create-user --email [second_admin_email] --password <password> --data '{"login_id": "SADMIN-10002", "role": "super_admin", "full_name": "[Full Name]"}'

-- After creating auth users, run these to link them:
-- UPDATE super_admins SET auth_user_id = (SELECT id FROM auth.users WHERE email = 'superadmin@bisu.edu.ph') WHERE s_admin_id = 'SADMIN-10001';
-- UPDATE super_admins SET auth_user_id = (SELECT id FROM auth.users WHERE email = '[second_admin_email]') WHERE s_admin_id = 'SADMIN-10002';

-- The profiles will be automatically created by the handle_new_user trigger
