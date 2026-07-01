-- Drop the existing unique constraint to update it
ALTER TABLE clearance_offices 
DROP CONSTRAINT IF EXISTS clearance_offices_clearance_id_office_key_designation_key;

-- Drop the existing foreign key constraint if it exists (from previous partial run)
ALTER TABLE clearance_offices 
DROP CONSTRAINT IF EXISTS clearance_offices_college_id_fkey;

-- Add college_id column to clearance_offices table to track which college a dean role is for
ALTER TABLE clearance_offices 
ADD COLUMN IF NOT EXISTS college_id BIGINT;

-- Add foreign key constraint to colleges table
ALTER TABLE clearance_offices 
ADD CONSTRAINT clearance_offices_college_id_fkey 
FOREIGN KEY (college_id) 
REFERENCES public.colleges(id) 
ON DELETE SET NULL;

-- Add comment to document the new column
COMMENT ON COLUMN clearance_offices.college_id IS 'For dean roles, specifies which college this dean assignment is for. NULL for non-dean roles.';

-- Add updated unique constraint that includes college_id to allow multiple deans with same office_key and designation_id but different colleges
ALTER TABLE clearance_offices 
ADD CONSTRAINT clearance_offices_clearance_id_office_key_designation_id_college_id_key 
UNIQUE (clearance_id, office_key, designation_id, college_id);
