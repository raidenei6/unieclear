-- Add Student Development Services to internal clearance template as the final office
-- This office must clear last for internal clearances

-- First, ensure the unique constraint exists (it was lost in migration 031)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'clearance_type_offices_campus_id_clearance_type_office_key_key'
  ) THEN
    ALTER TABLE clearance_type_offices
    ADD CONSTRAINT clearance_type_offices_campus_id_clearance_type_office_key_key
    UNIQUE (campus_id, clearance_type, office_key);
  END IF;
END $$;

DO $$
DECLARE
  c_id SMALLINT;
BEGIN
  FOR c_id IN SELECT id FROM campuses LOOP
    INSERT INTO clearance_type_offices (campus_id, clearance_type, office_key, title_override, sort_order) VALUES
      (c_id, 'internal', 'student_development_services', NULL, 13)
    ON CONFLICT (campus_id, clearance_type, office_key) DO NOTHING;
  END LOOP;
END $$;
