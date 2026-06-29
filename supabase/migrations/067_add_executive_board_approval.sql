-- Add executive board approval columns to student_clearance_statuses
-- This allows YTAB sub-users to assign students to Executive Board (President) for review
-- before the sub-user can approve the student

-- Add executive board approval columns
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'executive_board_assigned_at' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN executive_board_assigned_at TIMESTAMPTZ;
    
    RAISE NOTICE 'Added executive_board_assigned_at column';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'executive_board_assigned_by' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN executive_board_assigned_by UUID;
    
    RAISE NOTICE 'Added executive_board_assigned_by column';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'executive_board_approved_at' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN executive_board_approved_at TIMESTAMPTZ;
    
    RAISE NOTICE 'Added executive_board_approved_at column';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'executive_board_approved_by' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN executive_board_approved_by UUID;
    
    RAISE NOTICE 'Added executive_board_approved_by column';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' 
      AND column_name = 'executive_board_approval_remarks' 
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE student_clearance_statuses 
    ADD COLUMN executive_board_approval_remarks TEXT;
    
    RAISE NOTICE 'Added executive_board_approval_remarks column';
  END IF;
END $$;

-- Add index for executive board assignment queries
CREATE INDEX IF NOT EXISTS idx_student_clearance_statuses_executive_board_assigned 
ON student_clearance_statuses(executive_board_assigned_at) 
WHERE executive_board_assigned_at IS NOT NULL;

-- Add RLS policy to allow executive board members to update approval fields
DROP POLICY IF EXISTS executive_board_can_approve ON student_clearance_statuses;
CREATE POLICY executive_board_can_approve ON student_clearance_statuses
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM executive_board eb
      JOIN users u ON u.auth_user_id = auth.uid()
      WHERE LOWER(eb.position) IN ('president', 'adviser for org')
      AND eb.organization_id IN (
        SELECT organization_id 
        FROM organizations 
        WHERE organization_code = 'YTAB'
      )
      AND u.is_active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM executive_board eb
      JOIN users u ON u.auth_user_id = auth.uid()
      WHERE LOWER(eb.position) IN ('president', 'adviser for org')
      AND eb.organization_id IN (
        SELECT organization_id 
        FROM organizations 
        WHERE organization_code = 'YTAB'
      )
      AND u.is_active = true
    )
  );

-- Add RLS policy to allow YTAB sub-users to assign to executive board
DROP POLICY IF EXISTS ytab_sub_user_can_assign_executive_board ON student_clearance_statuses;
CREATE POLICY ytab_sub_user_can_assign_executive_board ON student_clearance_statuses
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM office_sub_users osu
      WHERE osu.ismis_id = (
        SELECT ismis_id::TEXT 
        FROM users 
        WHERE auth_user_id = auth.uid()
      )
      AND osu.organization_id IN (
        SELECT organization_id 
        FROM organizations 
        WHERE organization_code = 'YTAB'
      )
      AND osu.is_active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM office_sub_users osu
      WHERE osu.ismis_id = (
        SELECT ismis_id::TEXT 
        FROM users 
        WHERE auth_user_id = auth.uid()
      )
      AND osu.organization_id IN (
        SELECT organization_id 
        FROM organizations 
        WHERE organization_code = 'YTAB'
      )
      AND osu.is_active = true
    )
  );
