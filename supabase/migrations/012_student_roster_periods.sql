-- student_roster_periods table to track which academic year/semester a student roster belongs to
CREATE TABLE IF NOT EXISTS student_roster_periods (
  roster_period_id BIGSERIAL PRIMARY KEY,
  school_year VARCHAR(20) NOT NULL,
  semester VARCHAR(20) NOT NULL,
  campus VARCHAR(100) NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_student_roster_periods_school_year ON student_roster_periods(school_year);
CREATE INDEX IF NOT EXISTS idx_student_roster_periods_semester ON student_roster_periods(semester);
CREATE INDEX IF NOT EXISTS idx_student_roster_periods_campus ON student_roster_periods(campus);
CREATE INDEX IF NOT EXISTS idx_student_roster_periods_uploaded_at ON student_roster_periods(uploaded_at);

-- Unique constraint to prevent duplicate uploads for same campus, school year, and semester
CREATE UNIQUE INDEX IF NOT EXISTS idx_student_roster_periods_unique ON student_roster_periods(school_year, semester, campus);

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION update_student_roster_periods_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_student_roster_periods_updated_at
  BEFORE UPDATE ON student_roster_periods
  FOR EACH ROW
  EXECUTE FUNCTION update_student_roster_periods_updated_at();

-- Enable RLS
ALTER TABLE student_roster_periods ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Admins can insert roster periods
CREATE POLICY roster_period_insert_admin ON student_roster_periods
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
  );

-- Admins can view all roster periods
CREATE POLICY roster_period_select_admin ON student_roster_periods
  FOR SELECT TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
  );

-- Admins can update roster periods
CREATE POLICY roster_period_update_admin ON student_roster_periods
  FOR UPDATE TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
  );

-- Admins can delete roster periods
CREATE POLICY roster_period_delete_admin ON student_roster_periods
  FOR DELETE TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
  );

-- Add roster_period_id to students table to track which roster period they belong to
ALTER TABLE students ADD COLUMN IF NOT EXISTS roster_period_id BIGINT REFERENCES student_roster_periods(roster_period_id) ON DELETE SET NULL;
