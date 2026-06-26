-- Fix roster_period_id data type conflict
-- The column was incorrectly created as UUID in some migrations but should be BIGINT
-- to match the student_roster_periods table (BIGSERIAL PRIMARY KEY)

DO $$
BEGIN
  -- Check if the column exists and has the wrong type (UUID)
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'students' 
    AND column_name = 'roster_period_id' 
    AND table_schema = 'public'
    AND data_type = 'uuid'
  ) THEN
    -- Drop the foreign key constraint if it exists
    IF EXISTS (
      SELECT 1 FROM pg_constraint 
      WHERE conname = 'students_roster_period_id_fkey'
    ) THEN
      ALTER TABLE students DROP CONSTRAINT students_roster_period_id_fkey;
    END IF;
    
    -- Drop the column (this will also drop any data, but it should be recreated correctly)
    ALTER TABLE students DROP COLUMN roster_period_id;
    
    -- Re-add with correct type (BIGINT)
    ALTER TABLE students ADD COLUMN roster_period_id BIGINT;
    
    -- Re-add the foreign key constraint
    ALTER TABLE students
      ADD CONSTRAINT students_roster_period_id_fkey
      FOREIGN KEY (roster_period_id) REFERENCES student_roster_periods(roster_period_id) ON DELETE SET NULL;
      
    RAISE NOTICE 'Fixed roster_period_id column type from UUID to BIGINT';
  END IF;
END $$;
