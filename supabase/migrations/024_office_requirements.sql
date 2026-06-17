-- office_requirements: requirements an office broadcasts to all students.
-- Scoped to a campus + office_key. Every student in that campus whose clearance
-- includes the office sees these on their dashboard (read-only).
CREATE TABLE IF NOT EXISTS office_requirements (
  requirement_id BIGSERIAL PRIMARY KEY,
  campus_id SMALLINT NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  office_key TEXT NOT NULL,
  office_name TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_office_requirements_campus_office
  ON office_requirements(campus_id, office_key);
CREATE INDEX IF NOT EXISTS idx_office_requirements_created_at
  ON office_requirements(created_at);

-- Trigger to keep updated_at fresh
CREATE OR REPLACE FUNCTION update_office_requirements_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_office_requirements_updated_at
  BEFORE UPDATE ON office_requirements
  FOR EACH ROW
  EXECUTE FUNCTION update_office_requirements_updated_at();

-- Enable RLS
ALTER TABLE office_requirements ENABLE ROW LEVEL SECURITY;

-- Any authenticated user (students included) can read requirements.
CREATE POLICY requirement_select_authenticated ON office_requirements
  FOR SELECT TO authenticated
  USING (true);

-- Office staff can insert requirements for their own office + campus.
CREATE POLICY requirement_insert_office ON office_requirements
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM staff_users su
      WHERE su.auth_user_id = auth.uid()
        AND su.office = office_requirements.office_key
        AND su.campus_id = office_requirements.campus_id
    )
  );

-- Office staff can update requirements for their own office + campus.
CREATE POLICY requirement_update_office ON office_requirements
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM staff_users su
      WHERE su.auth_user_id = auth.uid()
        AND su.office = office_requirements.office_key
        AND su.campus_id = office_requirements.campus_id
    )
  );

-- Office staff can delete requirements for their own office + campus.
CREATE POLICY requirement_delete_office ON office_requirements
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM staff_users su
      WHERE su.auth_user_id = auth.uid()
        AND su.office = office_requirements.office_key
        AND su.campus_id = office_requirements.campus_id
    )
  );
