-- Connect the public.users table (custom username/password login table) to the
-- Supabase auth identity via profiles.id. Without this, the only link between a
-- `users` row and the staff/auth record was username/email, which made the edit
-- flow's lookup fragile and could leave system_access.user_uuid NULL.

-- 1. Add a stable foreign key from users -> profiles (auth identity).
ALTER TABLE public.users
ADD COLUMN IF NOT EXISTS auth_user_id UUID REFERENCES profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_users_auth_user_id ON public.users(auth_user_id);

COMMENT ON COLUMN public.users.auth_user_id IS
  'Foreign key to profiles(id) / Supabase Auth - stable link used to connect users to staff records and system_access.';

-- 2. Backfill existing rows from staff_users.
--    Prefer matching on email (most reliable), then fall back to the
--    "firstname.lastname" username convention used at creation time.
UPDATE public.users u
SET auth_user_id = su.auth_user_id
FROM staff_users su
WHERE u.auth_user_id IS NULL
  AND su.auth_user_id IS NOT NULL
  AND su.email IS NOT NULL
  AND lower(u.email) = lower(su.email);

UPDATE public.users u
SET auth_user_id = su.auth_user_id
FROM staff_users su
WHERE u.auth_user_id IS NULL
  AND su.auth_user_id IS NOT NULL
  AND u.username = lower(su.first_name) || '.' || lower(su.last_name);

-- 3. Backfill system_access.user_uuid where it is missing but we can now
--    resolve it through the newly-linked users rows (via auth_user_id).
UPDATE public.system_access sa
SET user_uuid = u.user_id
FROM public.users u
WHERE sa.user_uuid IS NULL
  AND sa.auth_user_id IS NOT NULL
  AND u.auth_user_id = sa.auth_user_id;
