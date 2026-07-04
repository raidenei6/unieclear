-- Add assigned_at column to student_clearance_statuses table
-- This stores when a sub-user was assigned using the legacy assigned_sub_user_id field

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'assigned_at' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN assigned_at TIMESTAMPTZ;
    
    RAISE NOTICE 'Added assigned_at column';
  END IF;
END $$;
