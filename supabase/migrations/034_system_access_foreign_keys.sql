-- Add foreign keys to system_access table to connect with users and profiles tables
-- This allows other systems to query system_access and check if a user can access their system

-- Add user_id (uuid) column to reference users table
ALTER TABLE system_access
ADD COLUMN IF NOT EXISTS user_uuid UUID REFERENCES users(user_id) ON DELETE CASCADE;

-- Add auth_user_id (uuid) column to reference profiles table (Supabase Auth)
ALTER TABLE system_access
ADD COLUMN IF NOT EXISTS auth_user_id UUID REFERENCES profiles(id) ON DELETE CASCADE;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_system_access_user_uuid ON system_access(user_uuid);
CREATE INDEX IF NOT EXISTS idx_system_access_auth_user_id ON system_access(auth_user_id);

-- Add comments for documentation
COMMENT ON COLUMN system_access.user_uuid IS 'Foreign key to users table - connects to other systems';
COMMENT ON COLUMN system_access.auth_user_id IS 'Foreign key to profiles table (Supabase Auth) - connects to authentication';
