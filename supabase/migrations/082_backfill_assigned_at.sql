-- Backfill assigned_at for existing student_sub_user_assignments records
-- Set assigned_at to the current timestamp for records where it's null

DO $$
BEGIN
  UPDATE student_sub_user_assignments
  SET assigned_at = NOW()
  WHERE assigned_at IS NULL;

  RAISE NOTICE 'Backfilled assigned_at for existing records';
END $$;
