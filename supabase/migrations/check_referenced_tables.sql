-- Check referenced table structures for foreign key constraints
-- Run this in Supabase SQL Editor

-- Check designations table structure
SELECT 
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'designations'
ORDER BY ordinal_position;

-- Check departments table structure
SELECT 
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'departments'
ORDER BY ordinal_position;

-- Check postgraduate_education_titles table structure
SELECT 
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'postgraduate_education_titles'
ORDER BY ordinal_position;
