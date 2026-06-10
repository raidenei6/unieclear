-- Manual User Creation Script
-- Run this in Supabase SQL Editor
-- This creates the staff_users records WITHOUT auth_user_id initially
-- You can update auth_user_id later after creating auth users via Supabase Auth API

-- First, get the campus_id for "BISU Main"
SELECT id FROM campuses WHERE name = 'BISU Main'; -- This should return 1

-- Get the c_admin_id for BISU Main campus
SELECT c_admin_id FROM campus_admins WHERE campus_id = 1;

-- SDS Admin
-- Password: (set in Supabase Auth when creating auth user)
-- Email: sds.admin@bisu.edu.ph
INSERT INTO staff_users (
  ismis_id,
  c_admin_id,
  campus_id,
  role,
  office,
  first_name,
  last_name,
  status,
  auth_user_id,
  email
) VALUES (
  900001, -- ISMIS ID
  (SELECT c_admin_id FROM campus_admins WHERE campus_id = 1), -- c_admin_id
  1, -- campus_id for BISU Main
  'sds_admin',
  NULL,
  'First', -- First Name
  'Last', -- Last Name
  'active',
  NULL, -- auth_user_id - set to NULL initially
  'sds.admin@bisu.edu.ph' -- Email
);

-- SAO Admin
-- Password: (set in Supabase Auth when creating auth user)
-- Email: sao.admin@bisu.edu.ph
INSERT INTO staff_users (
  ismis_id,
  c_admin_id,
  campus_id,
  role,
  office,
  first_name,
  last_name,
  status,
  auth_user_id,
  email
) VALUES (
  900002,
  (SELECT c_admin_id FROM campus_admins WHERE campus_id = 1),
  1,
  'sao_admin',
  NULL,
  'First',
  'Last',
  'active',
  NULL,
  'sao.admin@bisu.edu.ph'
);

-- Guard
-- Password: (set in Supabase Auth when creating auth user)
-- Email: guard@bisu.edu.ph
INSERT INTO staff_users (
  ismis_id,
  c_admin_id,
  campus_id,
  role,
  office,
  first_name,
  last_name,
  status,
  auth_user_id,
  email
) VALUES (
  900003,
  (SELECT c_admin_id FROM campus_admins WHERE campus_id = 1),
  1,
  'guard',
  NULL,
  'First',
  'Last',
  'active',
  NULL,
  'guard@bisu.edu.ph'
);

-- Accreditation Admin
-- Password: (set in Supabase Auth when creating auth user)
-- Email: accreditation.admin@bisu.edu.ph
INSERT INTO staff_users (
  ismis_id,
  c_admin_id,
  campus_id,
  role,
  office,
  first_name,
  last_name,
  status,
  auth_user_id,
  email
) VALUES (
  900004,
  (SELECT c_admin_id FROM campus_admins WHERE campus_id = 1),
  1,
  'accreditation_admin',
  NULL,
  'First',
  'Last',
  'active',
  NULL,
  'accreditation.admin@bisu.edu.ph'
);

-- MIS Director
-- Password: (set in Supabase Auth when creating auth user)
-- Email: mis.director@bisu.edu.ph
INSERT INTO staff_users (
  ismis_id,
  c_admin_id,
  campus_id,
  role,
  office,
  first_name,
  last_name,
  status,
  auth_user_id,
  email
) VALUES (
  900005,
  (SELECT c_admin_id FROM campus_admins WHERE campus_id = 1),
  1,
  'mis_director',
  NULL,
  'First',
  'Last',
  'active',
  NULL,
  'mis.director@bisu.edu.ph'
);

-- After creating auth users via Supabase Auth API, update the auth_user_id:
-- UPDATE staff_users SET auth_user_id = 'YOUR_AUTH_USER_UUID' WHERE ismis_id = 900001;
-- UPDATE staff_users SET auth_user_id = 'YOUR_AUTH_USER_UUID' WHERE ismis_id = 900002;
-- UPDATE staff_users SET auth_user_id = 'YOUR_AUTH_USER_UUID' WHERE ismis_id = 900003;
-- UPDATE staff_users SET auth_user_id = 'YOUR_AUTH_USER_UUID' WHERE ismis_id = 900004;
-- UPDATE staff_users SET auth_user_id = 'YOUR_AUTH_USER_UUID' WHERE ismis_id = 900005;
