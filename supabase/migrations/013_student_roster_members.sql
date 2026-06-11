-- Per-period roster membership.
--
-- Previously a student's roster period was tracked by a single column,
-- students.roster_period_id. Because students are keyed by school_id, importing
-- the same student under a second school year / semester reassigned that single
-- column and effectively removed the student from the earlier period. This
-- junction table lets one student belong to many roster periods at once, so
-- re-importing one period never affects another.
CREATE TABLE IF NOT EXISTS student_roster_members (
  roster_period_id BIGINT NOT NULL REFERENCES student_roster_periods(roster_period_id) ON DELETE CASCADE,
  school_id BIGINT NOT NULL,
  campus_id BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (roster_period_id, school_id)
);

CREATE INDEX IF NOT EXISTS idx_student_roster_members_school_id ON student_roster_members(school_id);
CREATE INDEX IF NOT EXISTS idx_student_roster_members_campus_id ON student_roster_members(campus_id);

-- Backfill membership from the existing single-period column so no current data
-- is lost when reads switch over to this table.
INSERT INTO student_roster_members (roster_period_id, school_id, campus_id)
SELECT s.roster_period_id, s.school_id, s.campus_id
FROM students s
WHERE s.roster_period_id IS NOT NULL
ON CONFLICT (roster_period_id, school_id) DO NOTHING;

-- RLS. Roster reads/writes run through the service-role client (which bypasses
-- RLS), but we enable it with admin policies for parity with
-- student_roster_periods.
ALTER TABLE student_roster_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY roster_member_insert_admin ON student_roster_members
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
  );

CREATE POLICY roster_member_select_admin ON student_roster_members
  FOR SELECT TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
  );

CREATE POLICY roster_member_delete_admin ON student_roster_members
  FOR DELETE TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
  );
