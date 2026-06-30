-- Add head_name and designation_id columns to saved_template_roles table
ALTER TABLE saved_template_roles 
ADD COLUMN IF NOT EXISTS head_name VARCHAR(255),
ADD COLUMN IF NOT EXISTS designation_id BIGINT;
