-- Add email column to staff_users table for office staff and registrar
ALTER TABLE staff_users 
ADD COLUMN email TEXT;

-- Add email column to profiles table for consistency
ALTER TABLE profiles 
ADD COLUMN email TEXT;

-- Create index for email lookups
CREATE INDEX idx_staff_users_email ON staff_users(email);
CREATE INDEX idx_profiles_email ON profiles(email);
