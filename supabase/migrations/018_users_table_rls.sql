-- Add RLS policies for users table
-- This table is used as a denormalized cache/reference for all user accounts

-- Enable RLS on users table
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Policy: Service role (admin operations) can manage users
CREATE POLICY "Service role can manage users" ON public.users
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Policy: Users can read their own record
CREATE POLICY "Users can read own record" ON public.users
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Policy: Super admins can read all users
CREATE POLICY "Super admins can read all users" ON public.users
  FOR SELECT TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'super_admin'
  );

-- Policy: Campus admins can read users (via campus_admins link)
CREATE POLICY "Campus admins can read users" ON public.users
  FOR SELECT TO authenticated
  USING (
    (SELECT c_admin_id FROM campus_admins WHERE auth_user_id = auth.uid()) IS NOT NULL
  );

-- Policy: Service role can insert users (for admin creation)
CREATE POLICY "Service role can insert users" ON public.users
  FOR INSERT TO service_role WITH CHECK (true);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_users_user_id ON public.users(user_id);
CREATE INDEX IF NOT EXISTS idx_users_username ON public.users(username);
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON public.users(role);
