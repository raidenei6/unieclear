-- Add college_id column to users table for dean assignments
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS college_id BIGINT;

-- Add foreign key constraint to colleges table
ALTER TABLE public.users 
ADD CONSTRAINT users_college_id_fkey 
FOREIGN KEY (college_id) 
REFERENCES public.colleges(id) 
ON DELETE SET NULL;

-- Add comment to document the new column
COMMENT ON COLUMN public.users.college_id IS 'For dean roles, specifies which college this dean is assigned to. NULL for non-dean roles.';
