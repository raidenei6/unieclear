-- Add flag type and flagger information columns
-- This allows distinguishing between signatory and executive board flags
-- and tracking the flagger's position and organization

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'flagged_by_type' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN flagged_by_type VARCHAR(20);
    
    RAISE NOTICE 'Added flagged_by_type column';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'flagger_position' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN flagger_position VARCHAR(100);
    
    RAISE NOTICE 'Added flagger_position column';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'flagger_organization' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN flagger_organization VARCHAR(200);
    
    RAISE NOTICE 'Added flagger_organization column';
  END IF;
END $$;
