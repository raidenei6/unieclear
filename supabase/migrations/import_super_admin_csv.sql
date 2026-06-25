-- Import Super Admin CSV Data
-- This imports the data from super_admins_rows (1).csv
-- Run this in Supabase SQL Editor

-- Delete existing super admins (optional - remove if you want to keep existing data)
DELETE FROM super_admins WHERE admin_id IN ('SADMIN-10001', 'SADMIN-10002');

-- Insert super admin data with correct password hash for "bisu123"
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
  '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW',
  'super_admin',
  'active',
  '2026-06-25 07:18:20.999651+00'
),
(
  'SADMIN-10002',
  'superadmin2@bisu.edu.ph',
  'James Ryan',
  'Lopez',
  '',
  '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW',
  'super_admin',
  'active',
  '2026-06-25 07:43:11.239731+00'
);

-- Verify the import
SELECT * FROM super_admins;

-- After running this, login with:
-- Email: superadmin@bisu.edu.ph or superadmin2@bisu.edu.ph
-- Password: bisu123
