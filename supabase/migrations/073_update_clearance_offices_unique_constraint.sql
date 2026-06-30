-- Add designation_id column to clearance_offices table
ALTER TABLE clearance_offices 
ADD COLUMN IF NOT EXISTS designation_id BIGINT;

-- Drop the old unique constraint
ALTER TABLE clearance_offices 
DROP CONSTRAINT IF EXISTS clearance_offices_clearance_id_office_key_key;

-- Add new unique constraint that allows multiple roles with same office but different designations
ALTER TABLE clearance_offices 
ADD CONSTRAINT clearance_offices_clearance_id_office_key_designation_key 
UNIQUE (clearance_id, office_key, designation_id);
