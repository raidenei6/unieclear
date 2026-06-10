-- held_students table to track students held by offices
CREATE TABLE IF NOT EXISTS held_students (
  hold_id BIGSERIAL PRIMARY KEY,
  student_clearance_status_id BIGINT NOT NULL REFERENCES student_clearance_statuses(id) ON DELETE CASCADE,
  office_id BIGINT NOT NULL REFERENCES clearance_offices(office_id) ON DELETE CASCADE,
  school_id BIGINT NOT NULL REFERENCES students(school_id) ON DELETE CASCADE,
  remarks TEXT NOT NULL,
  held_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  released_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_held_students_student_clearance_status ON held_students(student_clearance_status_id);
CREATE INDEX IF NOT EXISTS idx_held_students_office ON held_students(office_id);
CREATE INDEX IF NOT EXISTS idx_held_students_school ON held_students(school_id);
CREATE INDEX IF NOT EXISTS idx_held_students_held_at ON held_students(held_at);

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION update_held_students_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_held_students_updated_at
  BEFORE UPDATE ON held_students
  FOR EACH ROW
  EXECUTE FUNCTION update_held_students_updated_at();

-- Enable RLS
ALTER TABLE held_students ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Office staff can insert holds for their office
CREATE POLICY hold_insert_office ON held_students
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM clearance_offices co
      JOIN staff_users su ON su.ismis_id = co.staff_ismis_id
      WHERE co.office_id = held_students.office_id
        AND su.auth_user_id = auth.uid()
    )
  );

-- Office staff can view holds for their office
CREATE POLICY hold_select_office ON held_students
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM clearance_offices co
      JOIN staff_users su ON su.ismis_id = co.staff_ismis_id
      WHERE co.office_id = held_students.office_id
        AND su.auth_user_id = auth.uid()
    )
  );

-- Office staff can update holds for their office
CREATE POLICY hold_update_office ON held_students
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM clearance_offices co
      JOIN staff_users su ON su.ismis_id = co.staff_ismis_id
      WHERE co.office_id = held_students.office_id
        AND su.auth_user_id = auth.uid()
    )
  );

-- Office staff can delete holds for their office
CREATE POLICY hold_delete_office ON held_students
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM clearance_offices co
      JOIN staff_users su ON su.ismis_id = co.staff_ismis_id
      WHERE co.office_id = held_students.office_id
        AND su.auth_user_id = auth.uid()
    )
  );

-- Admins can view all holds
CREATE POLICY hold_select_admin ON held_students
  FOR SELECT TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
  );
