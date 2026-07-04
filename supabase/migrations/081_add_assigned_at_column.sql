-- Add assigned_at column to student_sub_user_assignments table
-- This stores when a sub-user was assigned to a student clearance status

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_sub_user_assignments' 
      AND column_name = 'assigned_at' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_sub_user_assignments 
    ADD COLUMN assigned_at TIMESTAMPTZ DEFAULT NOW();
    
    RAISE NOTICE 'Added assigned_at column';
  END IF;
END $$;
