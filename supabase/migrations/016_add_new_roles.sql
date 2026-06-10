-- Add new roles to the app_role enum
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'sds_admin';
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'sao_admin';
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'guard';
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'accreditation_admin';
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'mis_director';

-- Update the staff_users role check constraint to include new roles
ALTER TABLE staff_users 
DROP CONSTRAINT IF EXISTS staff_users_role_check;

ALTER TABLE staff_users 
ADD CONSTRAINT staff_users_role_check CHECK (role IN ('office', 'registrar', 'sds_admin', 'sao_admin', 'guard', 'accreditation_admin', 'mis_director'));
