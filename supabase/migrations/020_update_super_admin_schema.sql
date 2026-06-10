-- Update super_admins table to include email/password authentication
-- This moves super admin authentication from Supabase Auth to direct table storage

-- Add new columns to super_admins table
ALTER TABLE super_admins 
ADD COLUMN IF NOT EXISTS email TEXT UNIQUE,
ADD COLUMN IF NOT EXISTS first_name TEXT NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS last_name TEXT NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS middle_name TEXT,
ADD COLUMN IF NOT EXISTS password TEXT NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'super_admin',
ADD COLUMN IF NOT EXISTS status account_status NOT NULL DEFAULT 'active';

-- Drop the old auth_user_id foreign key (no longer needed)
ALTER TABLE super_admins 
DROP CONSTRAINT IF EXISTS super_admins_auth_user_id_fkey;

-- Drop the old auth_user_id column (no longer needed)
ALTER TABLE super_admins 
DROP COLUMN IF EXISTS auth_user_id;

-- Rename s_admin_id to admin_id for consistency
ALTER TABLE super_admins 
RENAME COLUMN s_admin_id TO admin_id;

-- Add unique constraint on admin_id (already primary key, but ensuring consistency)
ALTER TABLE super_admins 
ADD CONSTRAINT super_admins_admin_id_unique UNIQUE (admin_id);

-- Update campus_admins foreign key to reference the new admin_id
ALTER TABLE campus_admins 
DROP CONSTRAINT IF EXISTS campus_admins_s_admin_id_fkey;

ALTER TABLE campus_admins 
ADD CONSTRAINT campus_admins_admin_id_fkey 
FOREIGN KEY (s_admin_id) REFERENCES super_admins(admin_id) ON DELETE RESTRICT;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_super_admins_email ON super_admins(email);
CREATE INDEX IF NOT EXISTS idx_super_admins_status ON super_admins(status);
