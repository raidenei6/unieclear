-- Fix role values that were incorrectly set to 'staff'
-- 'staff' is a designation (job title), not a role (functional role)
-- Roles should be: office, registrar, sds_admin, sao_admin, guard, etc.

DO $$
BEGIN
  -- For users with role='staff' and office field set, change role to 'office'
  UPDATE users SET role = 'office' 
  WHERE role = 'staff' 
  AND office IS NOT NULL 
  AND office != '';
  
  -- For users with role='staff' and no office but with designation_id, 
  -- try to infer role from other fields or set to 'office' as default
  UPDATE users SET role = 'office' 
  WHERE role = 'staff' 
  AND (office IS NULL OR office = '');
  
  RAISE NOTICE 'Fixed role values from staff to appropriate roles';
END $$;
