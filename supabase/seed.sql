-- Dev seed (run after migrations in Supabase SQL Editor)
-- Auth users must be created via Supabase Dashboard or Admin API with matching login_id metadata.
-- Example metadata for auth.admin.createUser:
--   { "login_id": "SADMIN-00001", "role": "super_admin" }
--   { "login_id": "CADMIN-10001", "role": "admin", "campus_id": "1", "full_name": "Admin User" }

INSERT INTO super_admins (s_admin_id) VALUES ('SADMIN-00001')
ON CONFLICT (s_admin_id) DO NOTHING;

INSERT INTO campus_admins (c_admin_id, s_admin_id, campus_id, first_name, last_name)
VALUES ('CADMIN-10001', 'SADMIN-00001', 1, 'Admin', 'User')
ON CONFLICT (c_admin_id) DO NOTHING;

INSERT INTO students (
  school_id, c_admin_id, campus_id,
  last_name, first_name, sex, dob,
  college, course, year_level, address
) VALUES (
  202100123, 'CADMIN-10001', 1,
  'Dela Cruz', 'Juan', 'M', '2002-01-15',
  'CICS', 'BSIT', '4th Year', 'Tagbilaran City'
) ON CONFLICT (school_id) DO NOTHING;

INSERT INTO staff_users (
  ismis_id, c_admin_id, campus_id, role, office, first_name, last_name
) VALUES
  (10001, 'CADMIN-10001', 2, 'office', 'library', 'Maria', 'Santos'),
  (20001, 'CADMIN-10001', 1, 'registrar', NULL, 'Pedro', 'Garcia')
ON CONFLICT (ismis_id) DO NOTHING;
