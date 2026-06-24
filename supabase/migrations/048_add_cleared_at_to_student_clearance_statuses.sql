-- Add cleared_at timestamp column to student_clearance_statuses table
-- This tracks when a student was cleared by an office

ALTER TABLE student_clearance_statuses 
ADD COLUMN IF NOT EXISTS cleared_at TIMESTAMPTZ;
