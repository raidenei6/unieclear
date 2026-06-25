-- Add Super Admin with Plain Text Password
-- Run this in Supabase SQL Editor
-- This creates a super admin with plain text password (not bcrypt)

-- Insert super admin with plain text password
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
  'SADMIN-10003',
  'superadmin3@bisu.edu.ph',
  'Test',
  'Admin',
  '',
  'bisu123',  -- Plain text password
  'super_admin',
  'active',
  NOW()
) ON CONFLICT (admin_id) DO NOTHING;

-- Verify the super admin
SELECT * FROM super_admins WHERE admin_id = 'SADMIN-10003';

-- After running this, login with:
-- Email: superadmin3@bisu.edu.ph
-- Password: bisu123
