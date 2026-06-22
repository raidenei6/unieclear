-- Connect user_roles to the public.users table as well, not only profiles.
-- Previously user_roles.user_id referenced profiles(id) (the auth identity).
-- This adds a direct link to the users login table (mirrors system_access.user_uuid)
-- so role assignments can be resolved straight from the users record.

-- 1. Add a foreign key from user_roles -> users.
ALTER TABLE public.user_roles
ADD COLUMN IF NOT EXISTS user_uuid UUID REFERENCES users(user_id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_user_roles_user_uuid ON public.user_roles(user_uuid);

COMMENT ON COLUMN public.user_roles.user_uuid IS
  'Foreign key to users(user_id) - direct link to the login users table. user_id still references profiles(id) for the auth identity.';

-- 2. Backfill existing rows. user_roles.user_id equals profiles.id, which equals
--    users.auth_user_id, so we can resolve the users row through that link.
UPDATE public.user_roles ur
SET user_uuid = u.user_id
FROM public.users u
WHERE ur.user_uuid IS NULL
  AND u.auth_user_id = ur.user_id;
