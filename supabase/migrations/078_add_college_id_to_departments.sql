-- Add college_id column to departments table
-- This allows departments to be assigned to colleges

ALTER TABLE departments 
ADD COLUMN IF NOT EXISTS college_id BIGINT REFERENCES colleges(id) ON DELETE SET NULL;

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_departments_college 
  ON departments(college_id);

-- Add comment
COMMENT ON COLUMN departments.college_id IS 'The college this department belongs to (optional)';
