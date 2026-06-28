-- Add countersign feature to clearance system
-- This allows offices to assign countersigners who must approve before the head/director can clear

-- Add 'countersigned' status to office_clearance_status enum
ALTER TYPE office_clearance_status ADD VALUE IF NOT EXISTS 'countersigned';

-- Create office_countersigners table to track assigned countersigners per office
CREATE TABLE IF NOT EXISTS office_countersigners (
  id              BIGSERIAL PRIMARY KEY,
  office_id       BIGINT NOT NULL REFERENCES clearance_offices (office_id) ON DELETE CASCADE,
  staff_ismis_id  BIGINT NOT NULL REFERENCES users (ismis_id) ON DELETE CASCADE,
  assigned_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  assigned_by     UUID REFERENCES profiles (id) ON DELETE SET NULL,
  UNIQUE (office_id, staff_ismis_id)
);

CREATE INDEX IF NOT EXISTS idx_office_countersigners_office ON office_countersigners (office_id);
CREATE INDEX IF NOT EXISTS idx_office_countersigners_staff ON office_countersigners (staff_ismis_id);

-- Add countersign tracking columns to student_clearance_statuses
ALTER TABLE student_clearance_statuses
  ADD COLUMN IF NOT EXISTS countersign_status office_clearance_status DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS countersigned_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS countersigned_by UUID REFERENCES profiles (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS countersign_remarks TEXT;

-- Add updated_at trigger for office_countersigners
DROP TRIGGER IF EXISTS tr_office_countersigners_updated_at ON office_countersigners;
CREATE TRIGGER tr_office_countersigners_updated_at
  BEFORE UPDATE ON office_countersigners FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Enable RLS on office_countersigners
ALTER TABLE office_countersigners ENABLE ROW LEVEL SECURITY;

-- Office countersigners: office heads can manage countersigners for their office
DROP POLICY IF EXISTS office_countersigners_office_manage ON office_countersigners;
CREATE POLICY office_countersigners_office_manage ON office_countersigners
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM clearance_offices co
      JOIN staff_users su ON su.ismis_id = co.staff_ismis_id
      WHERE co.office_id = office_countersigners.office_id
        AND su.auth_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM clearance_offices co
      JOIN staff_users su ON su.ismis_id = co.staff_ismis_id
      WHERE co.office_id = office_countersigners.office_id
        AND su.auth_user_id = auth.uid()
    )
  );

-- Campus admins can manage countersigners within their campus
DROP POLICY IF EXISTS office_countersigners_admin_campus ON office_countersigners;
CREATE POLICY office_countersigners_admin_campus ON office_countersigners
  FOR ALL TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
    AND EXISTS (
      SELECT 1
      FROM clearance_offices co
      JOIN clearances c ON c.clearance_id = co.clearance_id
      WHERE co.office_id = office_countersigners.office_id
        AND c.campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
    )
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
    AND EXISTS (
      SELECT 1
      FROM clearance_offices co
      JOIN clearances c ON c.clearance_id = co.clearance_id
      WHERE co.office_id = office_countersigners.office_id
        AND c.campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
    )
  );

-- Registrars can manage countersigners within their campus
DROP POLICY IF EXISTS office_countersigners_registrar_campus ON office_countersigners;
CREATE POLICY office_countersigners_registrar_campus ON office_countersigners
  FOR ALL TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'registrar'
    AND EXISTS (
      SELECT 1
      FROM clearance_offices co
      JOIN clearances c ON c.clearance_id = co.clearance_id
      WHERE co.office_id = office_countersigners.office_id
        AND c.campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
    )
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'registrar'
    AND EXISTS (
      SELECT 1
      FROM clearance_offices co
      JOIN clearances c ON c.clearance_id = co.clearance_id
      WHERE co.office_id = office_countersigners.office_id
        AND c.campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
    )
  );

-- Countersigners can read their own assignments
DROP POLICY IF EXISTS office_countersigners_read_own ON office_countersigners;
CREATE POLICY office_countersigners_read_own ON office_countersigners
  FOR SELECT TO authenticated
  USING (staff_ismis_id IN (
    SELECT ismis_id FROM staff_users WHERE auth_user_id = auth.uid()
  ));

-- Read access for clearance workflow (within campus)
DROP POLICY IF EXISTS office_countersigners_read_campus ON office_countersigners;
CREATE POLICY office_countersigners_read_campus ON office_countersigners
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM clearance_offices co
      JOIN clearances c ON c.clearance_id = co.clearance_id
      WHERE co.office_id = office_countersigners.office_id
        AND c.campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
    )
    OR (SELECT role FROM profiles WHERE id = auth.uid()) = 'super_admin'
  );

-- Update student_clearance_statuses RLS to allow countersigners to update countersign fields
DROP POLICY IF EXISTS scs_countersign_update ON student_clearance_statuses;
CREATE POLICY scs_countersign_update ON student_clearance_statuses
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM office_countersigners oc
      JOIN staff_users su ON su.ismis_id = oc.staff_ismis_id
      WHERE oc.office_id = student_clearance_statuses.office_id
        AND su.auth_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM office_countersigners oc
      JOIN staff_users su ON su.ismis_id = oc.staff_ismis_id
      WHERE oc.office_id = student_clearance_statuses.office_id
        AND su.auth_user_id = auth.uid()
    )
  );
