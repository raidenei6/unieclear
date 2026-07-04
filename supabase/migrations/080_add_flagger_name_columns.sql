-- Add columns for flagger names
-- This stores the name of the person who flagged (signatory or executive board member)

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'flagger_name' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN flagger_name VARCHAR(200);
    
    RAISE NOTICE 'Added flagger_name column';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'executive_flagger_name' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN executive_flagger_name VARCHAR(200);
    
    RAISE NOTICE 'Added executive_flagger_name column';
  END IF;
END $$;
