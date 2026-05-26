-- Row Level Security for UECS
-- Tune policies as you wire the Next.js app to Supabase client.

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE super_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE campus_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE clearances ENABLE ROW LEVEL SECURITY;
ALTER TABLE clearance_offices ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_clearances ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_clearance_statuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE campuses ENABLE ROW LEVEL SECURITY;

-- Helper: current user's profile
CREATE OR REPLACE FUNCTION current_profile()
RETURNS profiles AS $$
  SELECT * FROM profiles WHERE id = auth.uid()
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Campuses: readable by all authenticated users
CREATE POLICY campuses_select ON campuses
  FOR SELECT TO authenticated USING (true);

-- Profiles: users read/update own row; super_admin reads all
CREATE POLICY profiles_select_own ON profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR (SELECT role FROM profiles WHERE id = auth.uid()) = 'super_admin'
    OR (
      (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
      AND campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
    )
  );

CREATE POLICY profiles_update_own ON profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Super admins: only super_admin role
CREATE POLICY super_admins_all ON super_admins
  FOR ALL TO authenticated
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'super_admin')
  WITH CHECK ((SELECT role FROM profiles WHERE id = auth.uid()) = 'super_admin');

-- Campus admins: super_admin manages; campus admin reads own
CREATE POLICY campus_admins_super ON campus_admins
  FOR ALL TO authenticated
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'super_admin')
  WITH CHECK ((SELECT role FROM profiles WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY campus_admins_read_own ON campus_admins
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid());

-- Students: campus admin CRUD within campus; students read self
CREATE POLICY students_admin_campus ON students
  FOR ALL TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
    AND campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
    AND campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
  );

CREATE POLICY students_read_self ON students
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid());

-- Staff: same campus scoping as students for admin
CREATE POLICY staff_admin_campus ON staff_users
  FOR ALL TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
    AND campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
    AND campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
  );

CREATE POLICY staff_read_self ON staff_users
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid());

-- Clearances: registrar + admin within campus; office reads assigned clearance offices
CREATE POLICY clearances_campus ON clearances
  FOR SELECT TO authenticated
  USING (
    campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
    OR (SELECT role FROM profiles WHERE id = auth.uid()) = 'super_admin'
  );

CREATE POLICY clearances_registrar_manage ON clearances
  FOR ALL TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'registrar')
    AND campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'registrar')
    AND campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
  );

-- Student clearance statuses: office staff updates rows for their assigned office
CREATE POLICY scs_office_update ON student_clearance_statuses
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM clearance_offices co
      JOIN staff_users su ON su.ismis_id = co.staff_ismis_id
      WHERE co.office_id = student_clearance_statuses.office_id
        AND su.auth_user_id = auth.uid()
    )
  );

CREATE POLICY scs_read_campus ON student_clearance_statuses
  FOR SELECT TO authenticated
  USING (true);
