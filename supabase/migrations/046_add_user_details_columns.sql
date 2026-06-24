-- Add additional columns to users table to store all form fields
ALTER TABLE public.users
ADD COLUMN IF NOT EXISTS ismis_id BIGINT,
ADD COLUMN IF NOT EXISTS designation_id BIGINT,
ADD COLUMN IF NOT EXISTS office TEXT,
ADD COLUMN IF NOT EXISTS rei_sub_department TEXT,
ADD COLUMN IF NOT EXISTS department_id BIGINT,
ADD COLUMN IF NOT EXISTS postgraduate_education_id BIGINT,
ADD COLUMN IF NOT EXISTS campus_id SMALLINT,
ADD COLUMN IF NOT EXISTS systems TEXT[];

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_users_ismis_id ON public.users(ismis_id);
CREATE INDEX IF NOT EXISTS idx_users_campus_id ON public.users(campus_id);
CREATE INDEX IF NOT EXISTS idx_users_designation_id ON public.users(designation_id);
