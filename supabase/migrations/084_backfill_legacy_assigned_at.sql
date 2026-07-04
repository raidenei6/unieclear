-- Backfill assigned_at for existing legacy assignments in student_clearance_statuses
-- This sets assigned_at to the created_at timestamp for records that have assigned_sub_user_id

DO $$
BEGIN
  -- Update records where assigned_sub_user_id is set but assigned_at is null
  -- Use the created_at timestamp as the assignment date
  UPDATE student_clearance_statuses
  SET assigned_at = created_at
  WHERE assigned_sub_user_id IS NOT NULL
    AND assigned_at IS NULL;
    
  RAISE NOTICE 'Backfilled assigned_at for % legacy assignments', (SELECT COUNT(*) FROM student_clearance_statuses WHERE assigned_sub_user_id IS NOT NULL);
END $$;
