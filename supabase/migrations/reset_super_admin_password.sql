-- Reset Super Admin Password to a known value
-- Run this in Supabase SQL Editor to set a password you know

-- Set password to "bisu123" (bcrypt hash pre-computed)
UPDATE super_admins
SET password = '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW'
WHERE email = 'superadmin@bisu.edu.ph';

-- Also update the second super admin
UPDATE super_admins
SET password = '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW'
WHERE email = 'superadmin2@bisu.edu.ph';

-- Verify the update
SELECT admin_id, email, first_name, last_name, status
FROM super_admins
WHERE email IN ('superadmin@bisu.edu.ph', 'superadmin2@bisu.edu.ph');

-- After running this, login with:
-- Email: superadmin@bisu.edu.ph or superadmin2@bisu.edu.ph
-- Password: bisu123
