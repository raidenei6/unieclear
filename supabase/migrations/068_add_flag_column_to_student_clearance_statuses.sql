-- Add flag column to student_clearance_statuses
-- This allows Executive Board to flag students for special attention or issues

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'flagged_at' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN flagged_at TIMESTAMPTZ;
    
    RAISE NOTICE 'Added flagged_at column';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'flagged_by' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN flagged_by UUID;
    
    RAISE NOTICE 'Added flagged_by column';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'flagged_remarks' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN flagged_remarks TEXT;
    
    RAISE NOTICE 'Added flagged_remarks column';
  END IF;
END $$;

-- Add index for flag queries
CREATE INDEX IF NOT EXISTS idx_student_clearance_statuses_flagged 
ON student_clearance_statuses(flagged_at) 
WHERE flagged_at IS NOT NULL;
