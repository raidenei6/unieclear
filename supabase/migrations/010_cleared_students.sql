-- cleared_students table to track students cleared by offices
CREATE TABLE IF NOT EXISTS cleared_students (
  clear_id BIGSERIAL PRIMARY KEY,
  student_clearance_status_id BIGINT NOT NULL REFERENCES student_clearance_statuses(id) ON DELETE CASCADE,
  office_id BIGINT NOT NULL REFERENCES clearance_offices(office_id) ON DELETE CASCADE,
  school_id BIGINT NOT NULL REFERENCES students(school_id) ON DELETE CASCADE,
  cleared_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_cleared_students_student_clearance_status ON cleared_students(student_clearance_status_id);
CREATE INDEX IF NOT EXISTS idx_cleared_students_office ON cleared_students(office_id);
CREATE INDEX IF NOT EXISTS idx_cleared_students_school ON cleared_students(school_id);
CREATE INDEX IF NOT EXISTS idx_cleared_students_cleared_at ON cleared_students(cleared_at);

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION update_cleared_students_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_cleared_students_updated_at
  BEFORE UPDATE ON cleared_students
  FOR EACH ROW
  EXECUTE FUNCTION update_cleared_students_updated_at();

-- Enable RLS
ALTER TABLE cleared_students ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Office staff can insert clears for their office
CREATE POLICY clear_insert_office ON cleared_students
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM clearance_offices co
      JOIN staff_users su ON su.ismis_id = co.staff_ismis_id
      WHERE co.office_id = cleared_students.office_id
        AND su.auth_user_id = auth.uid()
    )
  );

-- Office staff can view clears for their office
CREATE POLICY clear_select_office ON cleared_students
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM clearance_offices co
      JOIN staff_users su ON su.ismis_id = co.staff_ismis_id
      WHERE co.office_id = cleared_students.office_id
        AND su.auth_user_id = auth.uid()
    )
  );

-- Admins can view all clears
CREATE POLICY clear_select_admin ON cleared_students
  FOR SELECT TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
  );
