-- The violations table references students via fk_violation_student, but the
-- constraint was created without ON DELETE CASCADE. Every other table that
-- references students (held_students, cleared_students, student_clearances)
-- cascades, so clearing a campus roster fails on violations alone. Recreate the
-- constraint with ON DELETE CASCADE, preserving whatever column it references.
DO $$
DECLARE
  ref_col TEXT;
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_violation_student'
  ) THEN
    SELECT a.attname
      INTO ref_col
      FROM pg_constraint c
      JOIN pg_attribute a
        ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
     WHERE c.conname = 'fk_violation_student';

    ALTER TABLE violations DROP CONSTRAINT fk_violation_student;

    EXECUTE format(
      'ALTER TABLE violations ADD CONSTRAINT fk_violation_student '
      || 'FOREIGN KEY (%I) REFERENCES students (school_id) ON DELETE CASCADE',
      ref_col
    );
  END IF;
END $$;
