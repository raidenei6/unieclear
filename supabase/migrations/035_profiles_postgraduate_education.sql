-- Add postgraduate_education_id column to profiles table
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS postgraduate_education_id INTEGER REFERENCES postgraduate_education_titles(id) ON DELETE SET NULL;

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_profiles_postgraduate_education_id ON profiles(postgraduate_education_id);

-- Add comment for documentation
COMMENT ON COLUMN profiles.postgraduate_education_id IS 'Foreign key to postgraduate_education_titles table - stores user''s postgraduate education title';
