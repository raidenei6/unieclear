-- Add course-organization mapping table for Student Organization office
-- This maps courses to organizations so students can be assigned to the appropriate sub-user

CREATE TABLE IF NOT EXISTS course_organization_mappings (
  mapping_id BIGSERIAL PRIMARY KEY,
  campus_id SMALLINT NOT NULL REFERENCES campuses (id) ON DELETE CASCADE,
  course TEXT NOT NULL,
  organization_id BIGINT NOT NULL REFERENCES organizations (organization_id) ON DELETE CASCADE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campus_id, course)
);

CREATE INDEX IF NOT EXISTS idx_course_org_mappings_campus ON course_organization_mappings (campus_id);
CREATE INDEX IF NOT EXISTS idx_course_org_mappings_course ON course_organization_mappings (course);
CREATE INDEX IF NOT EXISTS idx_course_org_mappings_organization ON course_organization_mappings (organization_id);

-- Enable RLS
ALTER TABLE course_organization_mappings ENABLE ROW LEVEL SECURITY;

-- Campus admins can manage course-organization mappings
DROP POLICY IF EXISTS "Campus admins can manage course-organization mappings" ON course_organization_mappings;
CREATE POLICY "Campus admins can manage course-organization mappings"
  ON course_organization_mappings
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM profiles p
      JOIN campus_admins ca ON ca.auth_user_id = p.id
      WHERE p.id = auth.uid() AND ca.campus_id = course_organization_mappings.campus_id
    )
  );

-- Authenticated users can read course-organization mappings
DROP POLICY IF EXISTS "Authenticated users can read course-organization mappings" ON course_organization_mappings;
CREATE POLICY "Authenticated users can read course-organization mappings"
  ON course_organization_mappings
  FOR SELECT
  TO authenticated
  USING (true);

-- Updated at trigger
CREATE OR REPLACE FUNCTION update_course_organization_mappings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_course_organization_mappings_updated_at ON course_organization_mappings;
CREATE TRIGGER tr_course_organization_mappings_updated_at
  BEFORE UPDATE ON course_organization_mappings
  FOR EACH ROW
  EXECUTE FUNCTION update_course_organization_mappings_updated_at();

-- Add sub-user assignment and approval columns to student_clearance_statuses
ALTER TABLE student_clearance_statuses
  ADD COLUMN IF NOT EXISTS assigned_sub_user_id BIGINT REFERENCES office_sub_users (sub_user_id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sub_user_approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS sub_user_approved_by UUID REFERENCES profiles (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sub_user_approval_remarks TEXT;

CREATE INDEX IF NOT EXISTS idx_scs_assigned_sub_user ON student_clearance_statuses (assigned_sub_user_id);

-- Create a function to automatically assign students to sub-users based on course-organization mapping
CREATE OR REPLACE FUNCTION assign_student_to_sub_user()
RETURNS TRIGGER AS $$
DECLARE
  v_organization_id BIGINT;
  v_sub_user_id BIGINT;
  v_campus_id SMALLINT;
BEGIN
  -- Only apply this for student_organization office
  IF EXISTS (
    SELECT 1
    FROM clearance_offices co
    JOIN offices o ON o.office_id = co.office_id
    WHERE co.office_id = NEW.office_id AND o.office_key = 'student_organization'
  ) THEN
    -- Get the student's course
    SELECT s.course, s.campus_id INTO v_organization_id, v_campus_id
    FROM students s
    JOIN student_clearances sc ON sc.school_id = s.school_id
    WHERE sc.student_clearance_id = NEW.student_clearance_id;

    -- Find the organization for this course
    IF v_organization_id IS NOT NULL AND v_campus_id IS NOT NULL THEN
      SELECT com.organization_id INTO v_organization_id
      FROM course_organization_mappings com
      WHERE com.course = v_organization_id
        AND com.campus_id = v_campus_id
        AND com.is_active = true
      LIMIT 1;

      -- Find an active sub-user for this organization
      IF v_organization_id IS NOT NULL THEN
        SELECT osu.sub_user_id INTO v_sub_user_id
        FROM office_sub_users osu
        WHERE osu.organization_id = v_organization_id
          AND osu.is_active = true
        LIMIT 1;

        -- Assign the sub-user
        IF v_sub_user_id IS NOT NULL THEN
          NEW.assigned_sub_user_id = v_sub_user_id;
        END IF;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to auto-assign on insert
DROP TRIGGER IF EXISTS tr_assign_student_to_sub_user ON student_clearance_statuses;
CREATE TRIGGER tr_assign_student_to_sub_user
  BEFORE INSERT ON student_clearance_statuses
  FOR EACH ROW
  EXECUTE FUNCTION assign_student_to_sub_user();

-- Update RLS to allow sub-users to update their approval fields
DROP POLICY IF EXISTS scs_sub_user_update ON student_clearance_statuses;
CREATE POLICY scs_sub_user_update ON student_clearance_statuses
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM office_sub_users osu
      WHERE osu.sub_user_id::text = (
        SELECT (payload->>'subUserId')::text 
        FROM (SELECT current_setting('request.jwt.claims', true)::json as payload) as claims
      )
      AND osu.sub_user_id = student_clearance_statuses.assigned_sub_user_id
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM office_sub_users osu
      WHERE osu.sub_user_id::text = (
        SELECT (payload->>'subUserId')::text 
        FROM (SELECT current_setting('request.jwt.claims', true)::json as payload) as claims
      )
      AND osu.sub_user_id = student_clearance_statuses.assigned_sub_user_id
    )
  );

-- Seed sample course-organization mappings (example - adjust as needed)
INSERT INTO course_organization_mappings (campus_id, course, organization_id, created_by)
SELECT 
  c.id,
  'BSCS',
  o.organization_id,
  'system'
FROM campuses c
CROSS JOIN organizations o
WHERE o.organization_code = 'YTAB'
ON CONFLICT (campus_id, course) DO NOTHING;

INSERT INTO course_organization_mappings (campus_id, course, organization_id, created_by)
SELECT 
  c.id,
  'BSIT',
  o.organization_id,
  'system'
FROM campuses c
CROSS JOIN organizations o
WHERE o.organization_code = 'YTAB'
ON CONFLICT (campus_id, course) DO NOTHING;

-- Backfill existing student_clearance_statuses for student_organization office
-- This assigns existing students to sub-users based on course-organization mapping
UPDATE student_clearance_statuses scs
SET assigned_sub_user_id = (
  SELECT osu.sub_user_id
  FROM office_sub_users osu
  WHERE osu.organization_id = (
    SELECT com.organization_id
    FROM course_organization_mappings com
    JOIN students s ON s.course = com.course
    JOIN student_clearances sc ON sc.school_id = s.school_id
    WHERE sc.student_clearance_id = scs.student_clearance_id
      AND com.campus_id = s.campus_id::INTEGER
      AND com.is_active = true
    LIMIT 1
  )
  AND osu.is_active = true
  LIMIT 1
)
WHERE scs.assigned_sub_user_id IS NULL
AND EXISTS (
  SELECT 1
  FROM clearance_offices co
  JOIN offices o ON o.office_id = co.office_id
  WHERE co.office_id = scs.office_id
    AND o.office_key = 'student_organization'
);
