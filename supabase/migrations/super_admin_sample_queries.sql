-- Sample SQL queries for Super Admin

-- Insert a new super admin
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
  'SADMIN-001',
  'super.admin@bisu.edu.ph',
  'John',
  'Doe',
  'Smith',
  'password123', -- In production, use hashed passwords
  'super_admin',
  'active',
  NOW()
);

-- Insert another super admin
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
  'SADMIN-002',
  'admin2@bisu.edu.ph',
  'Jane',
  'Smith',
  'Marie',
  'password456', -- In production, use hashed passwords
  'super_admin',
  'active',
  NOW()
);

-- Select all super admins
SELECT
  admin_id,
  email,
  first_name,
  last_name,
  middle_name,
  role,
  status,
  created_at
FROM super_admins
WHERE status = 'active';

-- Update super admin password
UPDATE super_admins
SET password = 'newpassword123'
WHERE admin_id = 'SADMIN-001';

-- Update super admin status
UPDATE super_admins
SET status = 'inactive'
WHERE admin_id = 'SADMIN-001';

-- Delete a super admin
DELETE FROM super_admins
WHERE admin_id = 'SADMIN-001';

-- Check super admin login credentials
SELECT *
FROM super_admins
WHERE email = 'super.admin@bisu.edu.ph'
  AND password = 'password123'
  AND status = 'active';
