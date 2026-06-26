-- Add clearance_type column to clearances table
-- This column was missing from the initial schema but is needed for the new clearance type system

DO $$
BEGIN
  -- Add the column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'clearances' 
    AND column_name = 'clearance_type' 
    AND table_schema = 'public'
  ) THEN
    ALTER TABLE clearances 
    ADD COLUMN clearance_type TEXT NOT NULL DEFAULT 'internal';
    
    RAISE NOTICE 'Added clearance_type column to clearances table';
  END IF;
END $$;

-- Update the unique constraint to include clearance_type
-- First, drop the old unique constraint if it exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 
    FROM pg_constraint 
    WHERE conname = 'clearances_campus_id_school_year_semester_key'
  ) THEN
    ALTER TABLE clearances 
    DROP CONSTRAINT clearances_campus_id_school_year_semester_key;
    
    RAISE NOTICE 'Dropped old unique constraint on clearances';
  END IF;
END $$;

-- Add the new unique constraint including clearance_type
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM pg_constraint 
    WHERE conname = 'clearances_campus_id_school_year_semester_clearance_type_key'
  ) THEN
    ALTER TABLE clearances 
    ADD CONSTRAINT clearances_campus_id_school_year_semester_clearance_type_key 
    UNIQUE (campus_id, school_year, semester, clearance_type);
    
    RAISE NOTICE 'Added new unique constraint on clearances including clearance_type';
  END IF;
END $$;

-- Add foreign key constraint to clearance_types if the table exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 
    FROM information_schema.tables 
    WHERE table_name = 'clearance_types' 
    AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 
    FROM pg_constraint 
    WHERE conname = 'clearances_clearance_type_fkey'
  ) THEN
    ALTER TABLE clearances
    ADD CONSTRAINT clearances_clearance_type_fkey
    FOREIGN KEY (clearance_type) REFERENCES clearance_types (type_name) ON DELETE RESTRICT;
    
    RAISE NOTICE 'Added foreign key constraint from clearances.clearance_type to clearance_types.type_name';
  END IF;
END $$;
