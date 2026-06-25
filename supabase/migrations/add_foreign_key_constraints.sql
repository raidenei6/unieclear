-- Add foreign key constraints to users table
-- Run this in Supabase SQL Editor

DO $$
BEGIN
  -- First, ensure all existing role values in users table exist in designations table
  INSERT INTO designations (designation_key, display_name, description, sort_order)
  SELECT DISTINCT role, role, 'Auto-generated from users table', 100
  FROM users
  WHERE role IS NOT NULL
  AND role NOT IN (SELECT designation_key FROM designations)
  ON CONFLICT (designation_key) DO NOTHING;
  
  RAISE NOTICE 'Added missing designation keys from users table';

  -- Add foreign key constraint for role (references designations.designation_key)
  -- role column is already character varying(50) which matches designation_key TEXT type
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema = kcu.table_schema
    WHERE tc.table_name = 'users'
    AND tc.constraint_type = 'FOREIGN KEY'
    AND kcu.column_name = 'role'
  ) THEN
    ALTER TABLE users
    ADD CONSTRAINT users_role_fkey
    FOREIGN KEY (role)
    REFERENCES designations(designation_key)
    ON DELETE SET NULL;
    
    RAISE NOTICE 'Added foreign key constraint for role (designation_key)';
  END IF;

  -- Add foreign key constraint for designation_id (if still needed)
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema = kcu.table_schema
    WHERE tc.table_name = 'users'
    AND tc.constraint_type = 'FOREIGN KEY'
    AND kcu.column_name = 'designation_id'
  ) THEN
    ALTER TABLE users
    ADD CONSTRAINT users_designation_id_fkey
    FOREIGN KEY (designation_id)
    REFERENCES designations(designation_id)
    ON DELETE SET NULL;
    
    RAISE NOTICE 'Added foreign key constraint for designation_id';
  END IF;

  -- Add foreign key constraint for department_id
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema = kcu.table_schema
    WHERE tc.table_name = 'users'
    AND tc.constraint_type = 'FOREIGN KEY'
    AND kcu.column_name = 'department_id'
  ) THEN
    ALTER TABLE users
    ADD CONSTRAINT users_department_id_fkey
    FOREIGN KEY (department_id)
    REFERENCES departments(department_id)
    ON DELETE SET NULL;
    
    RAISE NOTICE 'Added foreign key constraint for department_id';
  END IF;
END $$;

-- Verify the foreign key constraints were added
SELECT 
  tc.constraint_name,
  kcu.column_name,
  ccu.table_name AS foreign_table_name,
  ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu
  ON tc.constraint_name = kcu.constraint_name
  AND tc.table_schema = kcu.table_schema
LEFT JOIN information_schema.constraint_column_usage ccu
  ON tc.constraint_name = ccu.constraint_name
WHERE tc.table_name = 'users'
AND tc.constraint_type = 'FOREIGN KEY'
AND kcu.column_name IN ('role', 'designation_id', 'department_id');
