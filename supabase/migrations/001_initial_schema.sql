-- UECS — BISU E-Clearance System
-- Supabase / PostgreSQL schema (improved from DeZign ERD)
--
-- Changes vs original create_postgresql.sql:
--   • snake_case names (no "Super Admin" / reserved word "User")
--   • TEXT login IDs (SADMIN-*, CADMIN-*, school_id, ismis_id) — not INTEGER
--   • students.school_id as PK (login); ismis_id reserved for office/registrar staff
--   • NO password columns — Supabase Auth (auth.users) holds credentials
--   • profiles bridges auth.users ↔ app roles
--   • timestamptz, enums, indexes, sensible ON DELETE rules

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
CREATE TYPE app_role AS ENUM (
  'super_admin',
  'admin',
  'student',
  'office',
  'registrar'
);

CREATE TYPE account_status AS ENUM ('active', 'inactive');

CREATE TYPE clearance_period_status AS ENUM ('draft', 'open', 'closed');

CREATE TYPE office_clearance_status AS ENUM ('cleared', 'pending', 'not_cleared');

CREATE TYPE student_overall_status AS ENUM ('cleared', 'pending', 'not_cleared');

CREATE TYPE sex_type AS ENUM ('M', 'F');

-- ---------------------------------------------------------------------------
-- Campuses (reference data)
-- ---------------------------------------------------------------------------
CREATE TABLE campuses (
  id          SMALLSERIAL PRIMARY KEY,
  code        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL UNIQUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO campuses (code, name) VALUES
  ('main', 'BISU Main'),
  ('clarin', 'BISU Clarin'),
  ('balilihan', 'BISU Balilihan');

-- ---------------------------------------------------------------------------
-- profiles — 1:1 with auth.users (all roles that can sign in)
-- ---------------------------------------------------------------------------
CREATE TABLE profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  login_id      TEXT NOT NULL UNIQUE,
  role          app_role NOT NULL,
  campus_id     SMALLINT REFERENCES campuses (id),
  full_name     TEXT,
  office        TEXT,
  status        account_status NOT NULL DEFAULT 'active',
  last_login_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT profiles_campus_required CHECK (
    role = 'super_admin'
    OR campus_id IS NOT NULL
  ),
  CONSTRAINT profiles_office_required CHECK (
    role <> 'office'
    OR office IS NOT NULL
  )
);

CREATE INDEX idx_profiles_role ON profiles (role);
CREATE INDEX idx_profiles_campus ON profiles (campus_id);

-- ---------------------------------------------------------------------------
-- super_admins (ERD: Super Admin) — head of all campuses
-- ---------------------------------------------------------------------------
CREATE TABLE super_admins (
  s_admin_id    TEXT PRIMARY KEY,
  auth_user_id  UUID UNIQUE REFERENCES profiles (id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- campus_admins (ERD: Admin) — one campus per admin account
-- ---------------------------------------------------------------------------
CREATE TABLE campus_admins (
  c_admin_id    TEXT PRIMARY KEY,
  s_admin_id    TEXT NOT NULL REFERENCES super_admins (s_admin_id) ON DELETE RESTRICT,
  auth_user_id  UUID UNIQUE REFERENCES profiles (id) ON DELETE SET NULL,
  campus_id     SMALLINT NOT NULL REFERENCES campuses (id),
  first_name    TEXT NOT NULL,
  last_name     TEXT NOT NULL,
  status        account_status NOT NULL DEFAULT 'active',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campus_id, c_admin_id)
);

CREATE INDEX idx_campus_admins_campus ON campus_admins (campus_id);
CREATE INDEX idx_campus_admins_super ON campus_admins (s_admin_id);

-- ---------------------------------------------------------------------------
-- students (ERD: Student) — login with school_id
-- ---------------------------------------------------------------------------
CREATE TABLE students (
  school_id     BIGINT PRIMARY KEY,
  c_admin_id    TEXT NOT NULL REFERENCES campus_admins (c_admin_id) ON DELETE RESTRICT,
  auth_user_id  UUID UNIQUE REFERENCES profiles (id) ON DELETE SET NULL,
  campus_id     SMALLINT NOT NULL REFERENCES campuses (id),
  last_name     TEXT NOT NULL,
  first_name    TEXT NOT NULL,
  middle_name   TEXT,
  sex           sex_type NOT NULL,
  dob           DATE NOT NULL,
  college       TEXT NOT NULL,
  course        TEXT NOT NULL,
  year_level    TEXT NOT NULL,
  address       TEXT NOT NULL,
  status        account_status NOT NULL DEFAULT 'active',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_students_campus ON students (campus_id);
CREATE INDEX idx_students_admin ON students (c_admin_id);
CREATE INDEX idx_students_name ON students (last_name, first_name);

-- ---------------------------------------------------------------------------
-- staff_users (ERD: User) — office heads / registrar; login with ismis_id
-- ---------------------------------------------------------------------------
CREATE TABLE staff_users (
  ismis_id      BIGINT PRIMARY KEY,
  c_admin_id    TEXT NOT NULL REFERENCES campus_admins (c_admin_id) ON DELETE RESTRICT,
  auth_user_id  UUID UNIQUE REFERENCES profiles (id) ON DELETE SET NULL,
  campus_id     SMALLINT NOT NULL REFERENCES campuses (id),
  role          app_role NOT NULL,
  office        TEXT,
  first_name    TEXT NOT NULL,
  last_name     TEXT NOT NULL,
  status        account_status NOT NULL DEFAULT 'active',
  last_login_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT staff_users_role_check CHECK (role IN ('office', 'registrar')),
  CONSTRAINT staff_users_office_check CHECK (
    role <> 'office'
    OR office IS NOT NULL
  )
);

CREATE INDEX idx_staff_users_campus ON staff_users (campus_id);
CREATE INDEX idx_staff_users_role ON staff_users (role);

-- ---------------------------------------------------------------------------
-- clearances (ERD: Clearance) — clearance period per campus
-- ---------------------------------------------------------------------------
CREATE TABLE clearances (
  clearance_id  BIGSERIAL PRIMARY KEY,
  campus_id     SMALLINT NOT NULL REFERENCES campuses (id),
  school_year   TEXT NOT NULL,
  semester      TEXT NOT NULL,
  status        clearance_period_status NOT NULL DEFAULT 'draft',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campus_id, school_year, semester)
);

CREATE INDEX idx_clearances_campus ON clearances (campus_id);

-- ---------------------------------------------------------------------------
-- clearance_offices (ERD: Clearance_Office) — offices in a clearance cycle
-- ---------------------------------------------------------------------------
CREATE TABLE clearance_offices (
  office_id     BIGSERIAL PRIMARY KEY,
  clearance_id  BIGINT NOT NULL REFERENCES clearances (clearance_id) ON DELETE CASCADE,
  staff_ismis_id BIGINT REFERENCES staff_users (ismis_id) ON DELETE SET NULL,
  office_key    TEXT NOT NULL,
  office_name   TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (clearance_id, office_key)
);

CREATE INDEX idx_clearance_offices_clearance ON clearance_offices (clearance_id);

-- ---------------------------------------------------------------------------
-- student_clearances (ERD: Student_Clearance)
-- ---------------------------------------------------------------------------
CREATE TABLE student_clearances (
  student_clearance_id  BIGSERIAL PRIMARY KEY,
  school_id             BIGINT NOT NULL REFERENCES students (school_id) ON DELETE CASCADE,
  clearance_id          BIGINT NOT NULL REFERENCES clearances (clearance_id) ON DELETE CASCADE,
  overall_status        student_overall_status NOT NULL DEFAULT 'pending',
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (school_id, clearance_id)
);

CREATE INDEX idx_student_clearances_clearance ON student_clearances (clearance_id);

-- ---------------------------------------------------------------------------
-- student_clearance_statuses (ERD: Student_Clearance_Status)
-- ---------------------------------------------------------------------------
CREATE TABLE student_clearance_statuses (
  id                    BIGSERIAL PRIMARY KEY,
  student_clearance_id  BIGINT NOT NULL REFERENCES student_clearances (student_clearance_id) ON DELETE CASCADE,
  office_id             BIGINT NOT NULL REFERENCES clearance_offices (office_id) ON DELETE CASCADE,
  status                office_clearance_status NOT NULL DEFAULT 'pending',
  remarks               TEXT,
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by            UUID REFERENCES profiles (id) ON DELETE SET NULL,
  UNIQUE (student_clearance_id, office_id)
);

CREATE INDEX idx_scs_student_clearance ON student_clearance_statuses (student_clearance_id);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_profiles_updated_at
  BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER tr_campus_admins_updated_at
  BEFORE UPDATE ON campus_admins FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER tr_students_updated_at
  BEFORE UPDATE ON students FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER tr_staff_users_updated_at
  BEFORE UPDATE ON staff_users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER tr_clearances_updated_at
  BEFORE UPDATE ON clearances FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER tr_student_clearances_updated_at
  BEFORE UPDATE ON student_clearances FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- Auto-create profile row when auth user is created (service role sets metadata)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_role app_role;
  v_login_id TEXT;
BEGIN
  v_login_id := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'login_id'), ''),
    NULLIF(TRIM(NEW.email), '')
  );
  IF v_login_id IS NULL THEN
    RETURN NEW;
  END IF;

  BEGIN
    v_role := COALESCE(
      NULLIF(NEW.raw_user_meta_data->>'role', '')::app_role,
      'student'::app_role
    );
  EXCEPTION WHEN OTHERS THEN
    v_role := 'student'::app_role;
  END;

  INSERT INTO public.profiles (id, login_id, role, campus_id, full_name, office)
  VALUES (
    NEW.id,
    v_login_id,
    v_role,
    NULLIF(NEW.raw_user_meta_data->>'campus_id', '')::SMALLINT,
    NULLIF(NEW.raw_user_meta_data->>'full_name', ''),
    NULLIF(NEW.raw_user_meta_data->>'office', '')
  )
  ON CONFLICT (id) DO UPDATE SET
    login_id = EXCLUDED.login_id,
    role = EXCLUDED.role,
    campus_id = EXCLUDED.campus_id,
    full_name = EXCLUDED.full_name,
    office = EXCLUDED.office,
    updated_at = now();

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
