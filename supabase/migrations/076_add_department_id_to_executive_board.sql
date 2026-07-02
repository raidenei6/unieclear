-- Add department_id column to executive_board table
ALTER TABLE executive_board ADD COLUMN IF NOT EXISTS department_id BIGINT REFERENCES departments(department_id) ON DELETE SET NULL;

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_executive_board_department ON executive_board(department_id);
