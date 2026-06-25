-- Create Super Admin Users via SQL Editor
-- Run this in Supabase SQL Editor to create super admin users
-- This uses the legacy super_admins table schema with email/password columns

-- Super Admin #1 (from CSV)
INSERT INTO super_admins (
  admin_id,
  email,
  first_name,
  last_name,
  middle_name,
  password,
  role,
  status,
  created_at
) VALUES (
  'SADMIN-10001',
  'superadmin@bisu.edu.ph',
  'James Ryan',
  'Lopez',
  '',
  '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5GyYxW5m5xO6i',
  'super_admin',
  'active',
  '2026-06-25 07:18:20.999651+00'
) ON CONFLICT (admin_id) DO NOTHING;

-- Super Admin #2
INSERT INTO super_admins (
  admin_id,
  email,
  first_name,
  last_name,
  middle_name,
  password,
  role,
  status,
  created_at
) VALUES (
  'SADMIN-10002',
  'superadmin2@bisu.edu.ph',
  'James Ryan',
  'Lopez',
  '',
  '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5GyYxW5m5xO6i', -- Same hash (change after first login)
  'super_admin',
  'active',
  NOW()
) ON CONFLICT (admin_id) DO NOTHING;

-- Verify the super admins
SELECT 
  admin_id,
  email,
  first_name,
  last_name,
  role,
  status,
  created_at
FROM super_admins
WHERE role = 'super_admin';
