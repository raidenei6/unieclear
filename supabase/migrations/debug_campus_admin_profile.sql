-- Debug Campus Admin Profile
-- Run this in Supabase SQL Editor

-- Check campus admin data
SELECT * FROM campus_admins WHERE c_admin_id = 'CADMIN-10010';

-- Check if they have a profile
SELECT * FROM profiles WHERE id = 'e7671484-74a5-4853-a035-fdbdb8dba96a';

-- Check auth user
SELECT id, email, raw_user_meta_data FROM auth.users WHERE id = 'e7671484-74a5-4853-a035-fdbdb8dba96a';
