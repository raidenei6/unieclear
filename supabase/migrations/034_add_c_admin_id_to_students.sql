-- Add c_admin_id column to students table if it doesn't exist
-- This is needed for student roster uploads to work properly

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'students' AND column_name = 'c_admin_id' AND table_schema = 'public'
  ) THEN
    ALTER TABLE students ADD COLUMN c_admin_id TEXT;
    
    -- Add foreign key constraint
    ALTER TABLE students
      ADD CONSTRAINT students_c_admin_id_fkey
      FOREIGN KEY (c_admin_id) REFERENCES campus_admins (c_admin_id) ON DELETE RESTRICT;
      
    -- Create index for faster lookups
    CREATE INDEX idx_students_admin ON students (c_admin_id);
  END IF;
END $$;

-- Ensure school_id is set as primary key for upsert operations
DO $$
BEGIN
  -- Check if school_id is already the primary key
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema = kcu.table_schema
    WHERE tc.table_name = 'students'
      AND tc.table_schema = 'public'
      AND tc.constraint_type = 'PRIMARY KEY'
      AND kcu.column_name = 'school_id'
  ) THEN
    -- If there's a different primary key, drop it first
    IF EXISTS (
      SELECT 1 FROM information_schema.table_constraints
      WHERE table_name = 'students'
        AND table_schema = 'public'
        AND constraint_type = 'PRIMARY KEY'
    ) THEN
      ALTER TABLE students DROP CONSTRAINT students_pkey;
    END IF;
    
    -- Add school_id as primary key
    ALTER TABLE students ADD CONSTRAINT students_pkey PRIMARY KEY (school_id);
  END IF;
END $$;
