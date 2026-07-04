-- Add separate columns for executive board flags
-- This allows both signatory and executive flags to coexist

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'executive_flagged_at' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN executive_flagged_at TIMESTAMPTZ;
    
    RAISE NOTICE 'Added executive_flagged_at column';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'executive_flagged_by' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN executive_flagged_by UUID;
    
    RAISE NOTICE 'Added executive_flagged_by column';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'executive_flagged_remarks' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN executive_flagged_remarks TEXT;
    
    RAISE NOTICE 'Added executive_flagged_remarks column';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'executive_flagger_position' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN executive_flagger_position VARCHAR(100);
    
    RAISE NOTICE 'Added executive_flagger_position column';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'executive_flagger_organization' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN executive_flagger_organization VARCHAR(200);
    
    RAISE NOTICE 'Added executive_flagger_organization column';
  END IF;
END $$;

-- Add index for executive flag queries
CREATE INDEX IF NOT EXISTS idx_student_clearance_statuses_executive_flagged 
ON student_clearance_statuses(executive_flagged_at) 
WHERE executive_flagged_at IS NOT NULL;
