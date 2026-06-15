-- Add Research Director, Extension, and Innovation roles to the app_role enum
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'research_director';
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'extension';
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'innovation';

-- Update the staff_users role check constraint to include the new roles.
-- Compare as text (role::text) so the literals are NOT cast to app_role —
-- this avoids the "unsafe use of new value" error when the enum value was
-- added earlier in the same transaction.
ALTER TABLE staff_users
DROP CONSTRAINT IF EXISTS staff_users_role_check;

ALTER TABLE staff_users
ADD CONSTRAINT staff_users_role_check CHECK (
  role::text IN ('office', 'registrar', 'sds_admin', 'sao_admin', 'guard', 'accreditation_admin', 'mis_director', 'alumni_director', 'pio', 'paragon', 'research_director', 'extension', 'innovation')
);
