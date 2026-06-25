-- Combined migration to restore all UECS database tables
-- This combines migrations 001-051 into a single file for database restoration
-- Run this in Supabase SQL Editor to restore your database schema

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------------------
-- Enums (only create if not exists - skip if already present)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE app_role AS ENUM (
      'super_admin',
      'admin',
  'student',
      'office',
      'registrar',
      'sds_admin',
      'sao_admin',
      'guard',
      'accreditation_admin',
      'mis_director',
      'alumni_director',
      'pio',
      'paragon',
      'research_director',
      'extension',
      'innovation'
    );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'account_status') THEN
    CREATE TYPE account_status AS ENUM ('active', 'inactive');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'clearance_period_status') THEN
    CREATE TYPE clearance_period_status AS ENUM ('draft', 'open', 'closed');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'office_clearance_status') THEN
    CREATE TYPE office_clearance_status AS ENUM ('cleared', 'pending', 'not_cleared', 'hold');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'student_overall_status') THEN
    CREATE TYPE student_overall_status AS ENUM ('cleared', 'pending', 'not_cleared');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'sex_type') THEN
    CREATE TYPE sex_type AS ENUM ('M', 'F');
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Campuses (reference data)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS campuses (
  id          SMALLSERIAL PRIMARY KEY,
  code        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL UNIQUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO campuses (code, name) VALUES
  ('main', 'BISU Main'),
  ('clarin', 'BISU Clarin'),
  ('balilihan', 'BISU Balilihan')
ON CONFLICT (code) DO NOTHING;

-- ---------------------------------------------------------------------------
-- profiles — 1:1 with auth.users (all roles that can sign in)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS profiles (
  id            UUID PRIMARY KEY,
  login_id      TEXT NOT NULL UNIQUE,
  role          TEXT NOT NULL,
  campus_id     SMALLINT,
  full_name     TEXT,
  office        TEXT,
  email         TEXT,
  status        account_status NOT NULL DEFAULT 'active',
  last_login_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  postgraduate_education_id INTEGER,
  department_id BIGINT,
  rank TEXT,
  designation_id BIGINT,
  CONSTRAINT profiles_campus_required CHECK (
    role = 'super_admin'
    OR campus_id IS NOT NULL
  )
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'profiles' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'status') THEN
      ALTER TABLE profiles ADD COLUMN status account_status NOT NULL DEFAULT 'active';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'role') THEN
      ALTER TABLE profiles ADD COLUMN role TEXT NOT NULL DEFAULT 'student';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'postgraduate_education_id') THEN
      ALTER TABLE profiles ADD COLUMN postgraduate_education_id INTEGER;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'department_id') THEN
      ALTER TABLE profiles ADD COLUMN department_id BIGINT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'rank') THEN
      ALTER TABLE profiles ADD COLUMN rank TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'designation_id') THEN
      ALTER TABLE profiles ADD COLUMN designation_id BIGINT;
    END IF;
  END IF;
END $$;

-- Add foreign key constraints
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'profiles_id_fkey'
  ) THEN
    ALTER TABLE profiles
      ADD CONSTRAINT profiles_id_fkey
      FOREIGN KEY (id) REFERENCES auth.users (id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'campus_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'profiles_campus_id_fkey'
  ) THEN
    ALTER TABLE profiles
      ADD CONSTRAINT profiles_campus_id_fkey
      FOREIGN KEY (campus_id) REFERENCES campuses (id);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'role' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_profiles_role;
    CREATE INDEX idx_profiles_role ON profiles (role);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'campus_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_profiles_campus;
    CREATE INDEX idx_profiles_campus ON profiles (campus_id);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'email'
  ) THEN
    DROP INDEX IF EXISTS idx_profiles_email;
    CREATE INDEX idx_profiles_email ON profiles (email);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'postgraduate_education_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_profiles_postgraduate_education_id;
    CREATE INDEX idx_profiles_postgraduate_education_id ON profiles (postgraduate_education_id);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'department_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_profiles_department;
    CREATE INDEX idx_profiles_department ON profiles (department_id);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- super_admins (ERD: Super Admin) — head of all campuses
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS super_admins (
  admin_id    TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  middle_name TEXT,
  password TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'super_admin',
  status account_status NOT NULL DEFAULT 'active',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'super_admins' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'super_admins' AND column_name = 'status') THEN
      ALTER TABLE super_admins ADD COLUMN status account_status NOT NULL DEFAULT 'active';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'super_admins' AND column_name = 'admin_id') THEN
      ALTER TABLE super_admins ADD COLUMN admin_id TEXT UNIQUE;
    END IF;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'super_admins' AND column_name = 'email'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_super_admins_email ON super_admins(email);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'super_admins' AND column_name = 'status'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_super_admins_status ON super_admins(status);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- campus_admins (ERD: Admin) — one campus per admin account
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS campus_admins (
  c_admin_id    TEXT PRIMARY KEY,
  admin_id    TEXT NOT NULL,
  auth_user_id  UUID UNIQUE,
  campus_id     SMALLINT NOT NULL,
  first_name    TEXT NOT NULL,
  last_name     TEXT NOT NULL,
  status        account_status NOT NULL DEFAULT 'active',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campus_id, c_admin_id)
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'campus_admins' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'campus_admins' AND column_name = 'status') THEN
      ALTER TABLE campus_admins ADD COLUMN status account_status NOT NULL DEFAULT 'active';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'campus_admins' AND column_name = 'admin_id') THEN
      ALTER TABLE campus_admins ADD COLUMN admin_id TEXT;
    END IF;
  END IF;
END $$;

-- Add foreign key constraints
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'campus_admins' AND column_name = 'admin_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'campus_admins_admin_id_fkey'
  ) THEN
    ALTER TABLE campus_admins
      ADD CONSTRAINT campus_admins_admin_id_fkey
      FOREIGN KEY (admin_id) REFERENCES super_admins (admin_id) ON DELETE RESTRICT;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'campus_admins' AND column_name = 'auth_user_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'campus_admins_auth_user_id_fkey'
  ) THEN
    ALTER TABLE campus_admins
      ADD CONSTRAINT campus_admins_auth_user_id_fkey
      FOREIGN KEY (auth_user_id) REFERENCES profiles (id) ON DELETE SET NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'campus_admins' AND column_name = 'campus_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'campus_admins_campus_id_fkey'
  ) THEN
    ALTER TABLE campus_admins
      ADD CONSTRAINT campus_admins_campus_id_fkey
      FOREIGN KEY (campus_id) REFERENCES campuses (id);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'campus_admins' AND column_name = 'campus_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_campus_admins_campus;
    CREATE INDEX idx_campus_admins_campus ON campus_admins (campus_id);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'campus_admins' AND column_name = 'admin_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_campus_admins_super;
    CREATE INDEX idx_campus_admins_super ON campus_admins (admin_id);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- students (ERD: Student) — login with school_id
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS students (
  school_id     BIGINT PRIMARY KEY,
  c_admin_id    TEXT NOT NULL,
  auth_user_id  UUID UNIQUE,
  campus_id     SMALLINT NOT NULL,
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
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  email VARCHAR(255),
  has_account BOOLEAN DEFAULT FALSE,
  roster_period_id BIGINT,
  postgraduate_education_id INTEGER
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'students' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'students' AND column_name = 'status') THEN
      ALTER TABLE students ADD COLUMN status account_status NOT NULL DEFAULT 'active';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'students' AND column_name = 'c_admin_id') THEN
      ALTER TABLE students ADD COLUMN c_admin_id TEXT;
    END IF;
  END IF;
END $$;

-- Add foreign key constraints
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'students' AND column_name = 'c_admin_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'students_c_admin_id_fkey'
  ) THEN
    ALTER TABLE students
      ADD CONSTRAINT students_c_admin_id_fkey
      FOREIGN KEY (c_admin_id) REFERENCES campus_admins (c_admin_id) ON DELETE RESTRICT;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'students' AND column_name = 'auth_user_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'students_auth_user_id_fkey'
  ) THEN
    ALTER TABLE students
      ADD CONSTRAINT students_auth_user_id_fkey
      FOREIGN KEY (auth_user_id) REFERENCES profiles (id) ON DELETE SET NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'students' AND column_name = 'campus_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'students_campus_id_fkey'
  ) THEN
    ALTER TABLE students
      ADD CONSTRAINT students_campus_id_fkey
      FOREIGN KEY (campus_id) REFERENCES campuses (id);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'students' AND column_name = 'campus_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_students_campus;
    CREATE INDEX idx_students_campus ON students (campus_id);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'students' AND column_name = 'c_admin_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_students_admin;
    CREATE INDEX idx_students_admin ON students (c_admin_id);
  END IF;
END $$;

DROP INDEX IF EXISTS idx_students_name;
CREATE INDEX idx_students_name ON students (last_name, first_name);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'students' AND column_name = 'email'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_students_email ON students (email);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- staff_users (ERD: User) — office heads / registrar; login with ismis_id
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS staff_users (
  ismis_id      BIGINT PRIMARY KEY,
  c_admin_id    TEXT NOT NULL,
  auth_user_id  UUID UNIQUE,
  campus_id     SMALLINT NOT NULL,
  role          TEXT NOT NULL,
  office        TEXT,
  first_name    TEXT NOT NULL,
  last_name     TEXT NOT NULL,
  middle_name   TEXT,
  email TEXT,
  status        account_status NOT NULL DEFAULT 'active',
  last_login_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  postgraduate_education_id INTEGER,
  designation_id BIGINT
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'staff_users' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'staff_users' AND column_name = 'status') THEN
      ALTER TABLE staff_users ADD COLUMN status account_status NOT NULL DEFAULT 'active';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'staff_users' AND column_name = 'c_admin_id') THEN
      ALTER TABLE staff_users ADD COLUMN c_admin_id TEXT;
    END IF;
  END IF;
END $$;

-- Add foreign key constraints
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'staff_users' AND column_name = 'c_admin_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'staff_users_c_admin_id_fkey'
  ) THEN
    ALTER TABLE staff_users
      ADD CONSTRAINT staff_users_c_admin_id_fkey
      FOREIGN KEY (c_admin_id) REFERENCES campus_admins (c_admin_id) ON DELETE RESTRICT;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'staff_users' AND column_name = 'auth_user_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'staff_users_auth_user_id_fkey'
  ) THEN
    ALTER TABLE staff_users
      ADD CONSTRAINT staff_users_auth_user_id_fkey
      FOREIGN KEY (auth_user_id) REFERENCES profiles (id) ON DELETE SET NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'staff_users' AND column_name = 'campus_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'staff_users_campus_id_fkey'
  ) THEN
    ALTER TABLE staff_users
      ADD CONSTRAINT staff_users_campus_id_fkey
      FOREIGN KEY (campus_id) REFERENCES campuses (id);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'staff_users' AND column_name = 'campus_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_staff_users_campus;
    CREATE INDEX idx_staff_users_campus ON staff_users (campus_id);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'staff_users' AND column_name = 'role' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_staff_users_role;
    CREATE INDEX idx_staff_users_role ON staff_users (role);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'staff_users' AND column_name = 'email'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_staff_users_email ON staff_users (email);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- clearances (ERD: Clearance) — clearance period per campus
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clearances (
  clearance_id  BIGSERIAL PRIMARY KEY,
  campus_id     SMALLINT NOT NULL,
  school_year   TEXT NOT NULL,
  semester      TEXT NOT NULL,
  status        clearance_period_status NOT NULL DEFAULT 'draft',
  clearance_type TEXT NOT NULL DEFAULT 'internal',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campus_id, school_year, semester, clearance_type)
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'clearances' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'clearances' AND column_name = 'status') THEN
      ALTER TABLE clearances ADD COLUMN status clearance_period_status NOT NULL DEFAULT 'draft';
    END IF;
  END IF;
END $$;

-- Add foreign key constraints
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'clearances' AND column_name = 'campus_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'clearances_campus_id_fkey'
  ) THEN
    ALTER TABLE clearances
      ADD CONSTRAINT clearances_campus_id_fkey
      FOREIGN KEY (campus_id) REFERENCES campuses (id);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'clearances' AND column_name = 'campus_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_clearances_campus;
    CREATE INDEX idx_clearances_campus ON clearances (campus_id);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- clearance_offices (ERD: Clearance_Office) — offices in a clearance cycle
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clearance_offices (
  office_id     BIGSERIAL PRIMARY KEY,
  clearance_id  BIGINT NOT NULL,
  staff_ismis_id BIGINT,
  office_key    TEXT NOT NULL,
  office_name   TEXT NOT NULL,
  head_name  TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (clearance_id, office_key)
);

DROP INDEX IF EXISTS idx_clearance_offices_clearance;
CREATE INDEX idx_clearance_offices_clearance ON clearance_offices (clearance_id);

-- Add foreign key constraints
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'clearance_offices' AND column_name = 'clearance_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'clearance_offices_clearance_id_fkey'
  ) THEN
    ALTER TABLE clearance_offices
      ADD CONSTRAINT clearance_offices_clearance_id_fkey
      FOREIGN KEY (clearance_id) REFERENCES clearances (clearance_id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'users' AND column_name = 'ismis_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'clearance_offices_staff_ismis_id_fkey'
  ) THEN
    ALTER TABLE clearance_offices
      ADD CONSTRAINT clearance_offices_staff_ismis_id_fkey
      FOREIGN KEY (staff_ismis_id) REFERENCES users (ismis_id) ON DELETE SET NULL;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- student_clearances (ERD: Student_Clearance)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_clearances (
  student_clearance_id  BIGSERIAL PRIMARY KEY,
  school_id             BIGINT NOT NULL,
  clearance_id          BIGINT NOT NULL,
  overall_status        student_overall_status NOT NULL DEFAULT 'pending',
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (school_id, clearance_id)
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'student_clearances' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'student_clearances' AND column_name = 'overall_status') THEN
      ALTER TABLE student_clearances ADD COLUMN overall_status student_overall_status NOT NULL DEFAULT 'pending';
    END IF;
  END IF;
END $$;

-- Add foreign key constraints
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'students' AND column_name = 'school_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'student_clearances_school_id_fkey'
  ) THEN
    ALTER TABLE student_clearances
      ADD CONSTRAINT student_clearances_school_id_fkey
      FOREIGN KEY (school_id) REFERENCES students (school_id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'student_clearances_clearance_id_fkey'
  ) THEN
    ALTER TABLE student_clearances
      ADD CONSTRAINT student_clearances_clearance_id_fkey
      FOREIGN KEY (clearance_id) REFERENCES clearances (clearance_id) ON DELETE CASCADE;
  END IF;
END $$;

DROP INDEX IF EXISTS idx_student_clearances_clearance;
CREATE INDEX idx_student_clearances_clearance ON student_clearances (clearance_id);

-- ---------------------------------------------------------------------------
-- student_clearance_statuses (ERD: Student_Clearance_Status)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_clearance_statuses (
  id                    BIGSERIAL PRIMARY KEY,
  student_clearance_id  BIGINT NOT NULL,
  office_id             BIGINT NOT NULL,
  status                office_clearance_status NOT NULL DEFAULT 'pending',
  remarks               TEXT,
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by            UUID,
  cleared_at TIMESTAMPTZ,
  UNIQUE (student_clearance_id, office_id)
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'student_clearance_statuses' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'student_clearance_statuses' AND column_name = 'status') THEN
      ALTER TABLE student_clearance_statuses ADD COLUMN status office_clearance_status NOT NULL DEFAULT 'pending';
    END IF;
  END IF;
END $$;

-- Add foreign key constraints
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' AND column_name = 'student_clearance_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'student_clearance_statuses_student_clearance_id_fkey'
  ) THEN
    ALTER TABLE student_clearance_statuses
      ADD CONSTRAINT student_clearance_statuses_student_clearance_id_fkey
      FOREIGN KEY (student_clearance_id) REFERENCES student_clearances (student_clearance_id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' AND column_name = 'office_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'student_clearance_statuses_office_id_fkey'
  ) THEN
    ALTER TABLE student_clearance_statuses
      ADD CONSTRAINT student_clearance_statuses_office_id_fkey
      FOREIGN KEY (office_id) REFERENCES clearance_offices (office_id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'student_clearance_statuses' AND column_name = 'updated_by' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'student_clearance_statuses_updated_by_fkey'
  ) THEN
    ALTER TABLE student_clearance_statuses
      ADD CONSTRAINT student_clearance_statuses_updated_by_fkey
      FOREIGN KEY (updated_by) REFERENCES profiles (id) ON DELETE SET NULL;
  END IF;
END $$;

DROP INDEX IF EXISTS idx_scs_student_clearance;
CREATE INDEX idx_scs_student_clearance ON student_clearance_statuses (student_clearance_id);

-- ---------------------------------------------------------------------------
-- Magic links table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS magic_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id BIGINT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'magic_links' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'magic_links' AND column_name = 'email') THEN
      ALTER TABLE magic_links ADD COLUMN email TEXT;
    END IF;
  END IF;
END $$;

-- Add foreign key constraint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'students' AND column_name = 'school_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'magic_links_school_id_fkey'
  ) THEN
    ALTER TABLE magic_links
      ADD CONSTRAINT magic_links_school_id_fkey
      FOREIGN KEY (school_id) REFERENCES students(school_id) ON DELETE CASCADE;
  END IF;
END $$;

DROP INDEX IF EXISTS idx_magic_links_token;
CREATE INDEX idx_magic_links_token ON magic_links (token);

DROP INDEX IF EXISTS idx_magic_links_school_id;
CREATE INDEX idx_magic_links_school_id ON magic_links (school_id);

DROP INDEX IF EXISTS idx_magic_links_expires_at;
CREATE INDEX idx_magic_links_expires_at ON magic_links (expires_at);

-- ---------------------------------------------------------------------------
-- OTP codes table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS otp_codes (
  id          BIGSERIAL PRIMARY KEY,
  student_id  BIGINT NOT NULL,
  email       TEXT NOT NULL,
  code        TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'otp_codes' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'otp_codes' AND column_name = 'email') THEN
      ALTER TABLE otp_codes ADD COLUMN email TEXT;
    END IF;
  END IF;
END $$;

DROP INDEX IF EXISTS idx_otp_codes_student;
CREATE INDEX idx_otp_codes_student ON otp_codes (student_id);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'otp_codes' AND column_name = 'email'
  ) THEN
    DROP INDEX IF EXISTS idx_otp_codes_email;
    CREATE INDEX idx_otp_codes_email ON otp_codes (email);
  END IF;
END $$;

DROP INDEX IF EXISTS idx_otp_codes_expires;
CREATE INDEX idx_otp_codes_expires ON otp_codes (expires_at);

-- ---------------------------------------------------------------------------
-- held_students table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS held_students (
  hold_id BIGSERIAL PRIMARY KEY,
  student_clearance_status_id BIGINT NOT NULL,
  office_id BIGINT NOT NULL,
  school_id BIGINT NOT NULL,
  remarks TEXT NOT NULL,
  held_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  released_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP INDEX IF EXISTS idx_held_students_student_clearance_status;
CREATE INDEX idx_held_students_student_clearance_status ON held_students (student_clearance_status_id);

DROP INDEX IF EXISTS idx_held_students_office;
CREATE INDEX idx_held_students_office ON held_students (office_id);

DROP INDEX IF EXISTS idx_held_students_school;
CREATE INDEX idx_held_students_school ON held_students (school_id);

DROP INDEX IF EXISTS idx_held_students_held_at;
CREATE INDEX idx_held_students_held_at ON held_students (held_at);

-- Add foreign key constraints
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'held_students' AND column_name = 'student_clearance_status_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'held_students_student_clearance_status_id_fkey'
  ) THEN
    ALTER TABLE held_students
      ADD CONSTRAINT held_students_student_clearance_status_id_fkey
      FOREIGN KEY (student_clearance_status_id) REFERENCES student_clearance_statuses(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'held_students' AND column_name = 'office_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'held_students_office_id_fkey'
  ) THEN
    ALTER TABLE held_students
      ADD CONSTRAINT held_students_office_id_fkey
      FOREIGN KEY (office_id) REFERENCES clearance_offices(office_id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'students' AND column_name = 'school_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'held_students_school_id_fkey'
  ) THEN
    ALTER TABLE held_students
      ADD CONSTRAINT held_students_school_id_fkey
      FOREIGN KEY (school_id) REFERENCES students(school_id) ON DELETE CASCADE;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- cleared_students table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cleared_students (
  clear_id BIGSERIAL PRIMARY KEY,
  student_clearance_status_id BIGINT NOT NULL,
  office_id BIGINT NOT NULL,
  school_id BIGINT NOT NULL,
  cleared_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP INDEX IF EXISTS idx_cleared_students_student_clearance_status;
CREATE INDEX idx_cleared_students_student_clearance_status ON cleared_students (student_clearance_status_id);

DROP INDEX IF EXISTS idx_cleared_students_office;
CREATE INDEX idx_cleared_students_office ON cleared_students (office_id);

DROP INDEX IF EXISTS idx_cleared_students_school;
CREATE INDEX idx_cleared_students_school ON cleared_students (school_id);

DROP INDEX IF EXISTS idx_cleared_students_cleared_at;
CREATE INDEX idx_cleared_students_cleared_at ON cleared_students (cleared_at);

-- Add foreign key constraints
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'cleared_students' AND column_name = 'student_clearance_status_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'cleared_students_student_clearance_status_id_fkey'
  ) THEN
    ALTER TABLE cleared_students
      ADD CONSTRAINT cleared_students_student_clearance_status_id_fkey
      FOREIGN KEY (student_clearance_status_id) REFERENCES student_clearance_statuses(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'cleared_students' AND column_name = 'office_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'cleared_students_office_id_fkey'
  ) THEN
    ALTER TABLE cleared_students
      ADD CONSTRAINT cleared_students_office_id_fkey
      FOREIGN KEY (office_id) REFERENCES clearance_offices(office_id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'students' AND column_name = 'school_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'cleared_students_school_id_fkey'
  ) THEN
    ALTER TABLE cleared_students
      ADD CONSTRAINT cleared_students_school_id_fkey
      FOREIGN KEY (school_id) REFERENCES students(school_id) ON DELETE CASCADE;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- student_roster_periods table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_roster_periods (
  roster_period_id BIGSERIAL PRIMARY KEY,
  school_year VARCHAR(20) NOT NULL,
  semester VARCHAR(20) NOT NULL,
  campus VARCHAR(100) NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  uploaded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP INDEX IF EXISTS idx_student_roster_periods_unique;
CREATE UNIQUE INDEX idx_student_roster_periods_unique ON student_roster_periods (school_year, semester, campus);

DROP INDEX IF EXISTS idx_student_roster_periods_school_year;
CREATE INDEX idx_student_roster_periods_school_year ON student_roster_periods (school_year);

DROP INDEX IF EXISTS idx_student_roster_periods_semester;
CREATE INDEX idx_student_roster_periods_semester ON student_roster_periods (semester);

DROP INDEX IF EXISTS idx_student_roster_periods_campus;
CREATE INDEX idx_student_roster_periods_campus ON student_roster_periods (campus);

DROP INDEX IF EXISTS idx_student_roster_periods_uploaded_at;
CREATE INDEX idx_student_roster_periods_uploaded_at ON student_roster_periods (uploaded_at);

-- Add foreign key constraint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'student_roster_periods' AND column_name = 'uploaded_by' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'student_roster_periods_uploaded_by_fkey'
  ) THEN
    ALTER TABLE student_roster_periods
      ADD CONSTRAINT student_roster_periods_uploaded_by_fkey
      FOREIGN KEY (uploaded_by) REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- student_roster_members table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_roster_members (
  roster_period_id BIGINT NOT NULL,
  school_id BIGINT NOT NULL,
  campus_id BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (roster_period_id, school_id)
);

DROP INDEX IF EXISTS idx_student_roster_members_school_id;
CREATE INDEX idx_student_roster_members_school_id ON student_roster_members (school_id);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'student_roster_members' AND column_name = 'campus_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_student_roster_members_campus_id;
    CREATE INDEX idx_student_roster_members_campus_id ON student_roster_members (campus_id);
  END IF;
END $$;

-- Add foreign key constraint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'student_roster_members' AND column_name = 'roster_period_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'student_roster_members_roster_period_id_fkey'
  ) THEN
    ALTER TABLE student_roster_members
      ADD CONSTRAINT student_roster_members_roster_period_id_fkey
      FOREIGN KEY (roster_period_id) REFERENCES student_roster_periods (roster_period_id) ON DELETE CASCADE;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- office_requirements table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS office_requirements (
  requirement_id BIGSERIAL PRIMARY KEY,
  campus_id SMALLINT NOT NULL,
  office_key TEXT NOT NULL,
  office_name TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'office_requirements' AND column_name = 'campus_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_office_requirements_campus_office;
    CREATE INDEX idx_office_requirements_campus_office ON office_requirements (campus_id, office_key);
  END IF;
END $$;

DROP INDEX IF EXISTS idx_office_requirements_created_at;
CREATE INDEX idx_office_requirements_created_at ON office_requirements (created_at);

-- Add foreign key constraints
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'office_requirements' AND column_name = 'campus_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'office_requirements_campus_id_fkey'
  ) THEN
    ALTER TABLE office_requirements
      ADD CONSTRAINT office_requirements_campus_id_fkey
      FOREIGN KEY (campus_id) REFERENCES campuses (id) ON DELETE CASCADE;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- offices table (campus-scoped master list)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS offices (
  office_id   BIGSERIAL PRIMARY KEY,
  campus_id   SMALLINT NOT NULL,
  office_key  TEXT NOT NULL,
  title       TEXT NOT NULL,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campus_id, office_key)
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'offices' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'offices' AND column_name = 'is_active') THEN
      ALTER TABLE offices ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT true;
    END IF;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'offices' AND column_name = 'campus_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_offices_campus;
    CREATE INDEX idx_offices_campus ON offices (campus_id, sort_order);
  END IF;
END $$;

-- Add foreign key constraint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'offices' AND column_name = 'campus_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'offices_campus_id_fkey'
  ) THEN
    ALTER TABLE offices
      ADD CONSTRAINT offices_campus_id_fkey
      FOREIGN KEY (campus_id) REFERENCES campuses (id) ON DELETE CASCADE;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- clearance_types table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clearance_types (
  type_id BIGSERIAL PRIMARY KEY,
  type_name TEXT NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'clearance_types' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'clearance_types' AND column_name = 'is_active') THEN
      ALTER TABLE clearance_types ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT true;
    END IF;
  END IF;
END $$;

INSERT INTO clearance_types (type_name, description) VALUES
  ('internal', 'Internal clearance for regular students'),
  ('graduating', 'Clearance for graduating students'),
  ('non_graduating', 'Clearance for non-graduating students')
ON CONFLICT (type_name) DO NOTHING;

-- Add foreign key constraint to clearances
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'clearances' AND column_name = 'clearance_type' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'clearances_clearance_type_fkey'
  ) THEN
    ALTER TABLE clearances
      ADD CONSTRAINT clearances_clearance_type_fkey
      FOREIGN KEY (clearance_type) REFERENCES clearance_types (type_name) ON DELETE RESTRICT;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- clearance_type_offices table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clearance_type_offices (
  template_id    BIGSERIAL PRIMARY KEY,
  campus_id      SMALLINT NOT NULL,
  clearance_type TEXT NOT NULL,
  office_key     TEXT NOT NULL,
  title_override TEXT,
  sort_order     INTEGER NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campus_id, clearance_type, office_key)
);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'clearance_type_offices' AND column_name = 'campus_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_ct_offices_lookup;
    CREATE INDEX idx_ct_offices_lookup ON clearance_type_offices (campus_id, clearance_type, sort_order);
  END IF;
END $$;

-- Add foreign key constraints
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'clearance_type_offices' AND column_name = 'campus_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'ct_offices_campus_id_fkey'
  ) THEN
    ALTER TABLE clearance_type_offices
      ADD CONSTRAINT ct_offices_campus_id_fkey
      FOREIGN KEY (campus_id) REFERENCES campuses (id) ON DELETE CASCADE;
  END IF;
END $$;

-- Add foreign key constraint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'clearance_type_offices' AND column_name = 'clearance_type' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'ct_offices_clearance_type_fkey'
  ) THEN
    ALTER TABLE clearance_type_offices
      ADD CONSTRAINT ct_offices_clearance_type_fkey
      FOREIGN KEY (clearance_type) REFERENCES clearance_types (type_name) ON DELETE RESTRICT;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- systems table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS systems (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  system_key TEXT NOT NULL,
  title TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  campus_id INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(system_key, campus_id)
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'systems' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'systems' AND column_name = 'is_active') THEN
      ALTER TABLE systems ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT true;
    END IF;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'systems' AND column_name = 'campus_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_systems_campus_id;
    CREATE INDEX idx_systems_campus_id ON systems (campus_id);
  END IF;
END $$;

DROP INDEX IF EXISTS idx_systems_system_key;
CREATE INDEX idx_systems_system_key ON systems (system_key);

-- Add foreign key constraint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'systems' AND column_name = 'campus_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'systems_campus_id_fkey'
  ) THEN
    ALTER TABLE systems
      ADD CONSTRAINT systems_campus_id_fkey
      FOREIGN KEY (campus_id) REFERENCES campuses (id) ON DELETE CASCADE;
  END IF;
END $$;

-- Seed initial systems
INSERT INTO systems (system_key, title, is_active, sort_order, campus_id)
SELECT 
  unnest(ARRAY['ais', 'svms', 'mis', 'afrms', 'ucms', 'reip', 'uecs']) as system_key,
  unnest(ARRAY['AIS', 'SVMS', 'MIS', 'AFRMS', 'UCMS', 'REIP', 'UECS']) as title,
  true,
  unnest(ARRAY[1, 2, 3, 4, 5, 6, 7]) as sort_order,
  id as campus_id
FROM campuses
ON CONFLICT (system_key, campus_id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- system_access table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS system_access (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  user_type TEXT NOT NULL CHECK (user_type IN ('student', 'staff')),
  user_id BIGINT NOT NULL,
  system_id BIGINT NOT NULL,
  user_uuid UUID,
  auth_user_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_type, user_id, system_id)
);

DROP INDEX IF EXISTS idx_system_access_user;
CREATE INDEX idx_system_access_user ON system_access (user_type, user_id);

DROP INDEX IF EXISTS idx_system_access_system_id;
CREATE INDEX idx_system_access_system_id ON system_access (system_id);

DROP INDEX IF EXISTS idx_system_access_user_uuid;
CREATE INDEX idx_system_access_user_uuid ON system_access (user_uuid);

DROP INDEX IF EXISTS idx_system_access_auth_user_id;
CREATE INDEX idx_system_access_auth_user_id ON system_access (auth_user_id);

-- Add foreign key constraints
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'system_access' AND column_name = 'system_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'system_access_system_id_fkey'
  ) THEN
    ALTER TABLE system_access
      ADD CONSTRAINT system_access_system_id_fkey
      FOREIGN KEY (system_id) REFERENCES systems (id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'system_access' AND column_name = 'auth_user_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'system_access_auth_user_id_fkey'
  ) THEN
    ALTER TABLE system_access
      ADD CONSTRAINT system_access_auth_user_id_fkey
      FOREIGN KEY (auth_user_id) REFERENCES profiles (id) ON DELETE CASCADE;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- user_roles table (for role definitions)
-- ---------------------------------------------------------------------------
DROP TABLE IF EXISTS user_roles CASCADE;
CREATE TABLE user_roles (
  role_id BIGSERIAL PRIMARY KEY,
  role_name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO user_roles (role_name, display_name, description) VALUES
  ('office', 'Office Staff', 'Office staff members'),
  ('registrar', 'Registrar', 'Registrar staff members'),
  ('sds_admin', 'SDS Admin', 'Student Development Services administrators'),
  ('sao_admin', 'SAO Admin', 'Student Affairs Office administrators'),
  ('guard', 'Guard', 'Security guard staff'),
  ('accreditation_admin', 'Accreditation Admin', 'Accreditation office administrators'),
  ('mis_director', 'MIS Director', 'Management Information Systems director'),
  ('alumni_director', 'Alumni Director', 'Alumni office director'),
  ('pio', 'PIO', 'Public Information Office staff'),
  ('paragon', 'Paragon', 'Paragon staff'),
  ('research_director', 'Research Director', 'Research office director'),
  ('extension', 'Extension', 'Extension services staff'),
  ('innovation', 'Innovation', 'Innovation and technology staff')
ON CONFLICT (role_name) DO NOTHING;

-- ---------------------------------------------------------------------------
-- roles table (for dynamic role management)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
  role_id BIGSERIAL PRIMARY KEY,
  role_key TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'roles' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'roles' AND column_name = 'is_active') THEN
      ALTER TABLE roles ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT true;
    END IF;
  END IF;
END $$;

DROP INDEX IF EXISTS idx_roles_key;
CREATE INDEX idx_roles_key ON roles (role_key);

DROP INDEX IF EXISTS idx_roles_active;
CREATE INDEX idx_roles_active ON roles (is_active);

INSERT INTO roles (role_key, display_name, description, sort_order) VALUES
  ('student', 'Student', 'Regular student users', 1),
  ('office', 'Office Staff', 'Office staff members', 2),
  ('registrar', 'Registrar', 'Registrar office staff', 3),
  ('admin', 'Campus Admin', 'Campus administrators', 4),
  ('super_admin', 'Super Admin', 'System super administrators', 5),
  ('sds_admin', 'SDS Admin', 'Student Development Services administrators', 6),
  ('sao_admin', 'SAO Admin', 'Student Affairs Office administrators', 7),
  ('guard', 'Guard', 'Security guards', 8),
  ('accreditation_admin', 'Accreditation Admin', 'Accreditation office administrators', 9),
  ('mis_director', 'MIS Director', 'Management Information Systems director', 10),
  ('alumni_director', 'Alumni Director', 'Alumni office director', 11),
  ('pio', 'PIO', 'Public Information Office staff', 12),
  ('paragon', 'Paragon', 'Paragon system administrators', 13),
  ('research_director', 'Research Director', 'Research office director', 14),
  ('extension', 'Extension', 'Extension office staff', 15),
  ('innovation', 'Innovation', 'Innovation office staff', 16);

-- ---------------------------------------------------------------------------
-- user_roles junction table (many-to-many users to roles)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_role_assignments (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL,
  user_uuid UUID,
  role TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, role)
);

DROP INDEX IF EXISTS idx_user_role_assignments_user;
CREATE INDEX idx_user_role_assignments_user ON user_role_assignments (user_id);

DROP INDEX IF EXISTS idx_user_role_assignments_role;
CREATE INDEX idx_user_role_assignments_role ON user_role_assignments (role);

DROP INDEX IF EXISTS idx_user_role_assignments_user_uuid;
CREATE INDEX idx_user_role_assignments_user_uuid ON user_role_assignments (user_uuid);

-- Add foreign key constraints
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'user_role_assignments' AND column_name = 'user_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'user_role_assignments_user_id_fkey'
  ) THEN
    ALTER TABLE user_role_assignments
      ADD CONSTRAINT user_role_assignments_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES profiles (id) ON DELETE CASCADE;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- ranks table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ranks (
  rank_id BIGSERIAL PRIMARY KEY,
  campus_id BIGINT NOT NULL,
  rank_key TEXT NOT NULL,
  title TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(campus_id, rank_key)
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'ranks' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ranks' AND column_name = 'is_active') THEN
      ALTER TABLE ranks ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT true;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ranks' AND column_name = 'campus_id') THEN
      ALTER TABLE ranks ADD COLUMN campus_id BIGINT REFERENCES campuses (id) ON DELETE CASCADE;
    END IF;
  END IF;
END $$;

-- Add foreign key constraint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'ranks' AND column_name = 'campus_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'ranks_campus_id_fkey'
  ) THEN
    ALTER TABLE ranks
      ADD CONSTRAINT ranks_campus_id_fkey
      FOREIGN KEY (campus_id) REFERENCES campuses (id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'ranks' AND column_name = 'campus_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_ranks_campus;
    CREATE INDEX idx_ranks_campus ON ranks (campus_id);

    DROP INDEX IF EXISTS idx_ranks_active;
    CREATE INDEX idx_ranks_active ON ranks (campus_id, is_active);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- designations table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS designations (
  designation_id BIGSERIAL PRIMARY KEY,
  designation_key TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'designations' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'designations' AND column_name = 'is_active') THEN
      ALTER TABLE designations ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT true;
    END IF;
  END IF;
END $$;

DROP INDEX IF EXISTS idx_designations_key;
CREATE INDEX idx_designations_key ON designations (designation_key);

DROP INDEX IF EXISTS idx_designations_active;
CREATE INDEX idx_designations_active ON designations (is_active);

INSERT INTO designations (designation_key, display_name, description, sort_order) VALUES
  ('head', 'Head', 'Head of office/department', 1),
  ('director', 'Director', 'Director of office/department', 2),
  ('staff', 'Staff', 'Regular staff member', 3),
  ('assistant', 'Assistant', 'Assistant staff', 4),
  ('coordinator', 'Coordinator', 'Coordinator', 5),
  ('supervisor', 'Supervisor', 'Supervisor', 6)
ON CONFLICT (designation_key) DO NOTHING;

-- ---------------------------------------------------------------------------
-- postgraduate_education_titles table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS postgraduate_education_titles (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

INSERT INTO postgraduate_education_titles (title) VALUES
  ('Dr.'),
  ('Engr.'),
  ('Arch.'),
  ('Atty.'),
  ('Prof.'),
  ('Mr.'),
  ('Ms.'),
  ('Mrs.')
ON CONFLICT (title) DO NOTHING;

-- ---------------------------------------------------------------------------
-- departments table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS departments (
  department_id BIGSERIAL PRIMARY KEY,
  campus_id SMALLINT NOT NULL,
  department_key TEXT NOT NULL,
  title TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campus_id, department_key)
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'departments' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'departments' AND column_name = 'is_active') THEN
      ALTER TABLE departments ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT true;
    END IF;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'departments' AND column_name = 'campus_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_departments_campus;
    CREATE INDEX idx_departments_campus ON departments (campus_id, sort_order);
  END IF;
END $$;

-- Add foreign key constraint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'departments' AND column_name = 'campus_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'departments_campus_id_fkey'
  ) THEN
    ALTER TABLE departments
      ADD CONSTRAINT departments_campus_id_fkey
      FOREIGN KEY (campus_id) REFERENCES campuses (id) ON DELETE CASCADE;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- users table (custom login table)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  user_id uuid not null default gen_random_uuid (),
  username character varying(100) not null,
  email character varying(255) not null,
  password character varying(255) not null,
  first_name character varying(50) not null,
  middle_name character varying(50) null,
  last_name character varying(50) not null,
  contact_number character varying(20) null,
  role character varying(50) not null,
  is_active boolean null default true,
  created_at timestamp with time zone null default now(),
  auth_user_id uuid null,
  ismis_id BIGINT,
  designation_id BIGINT,
  office TEXT,
  rei_sub_department TEXT,
  department_id BIGINT,
  postgraduate_education_id BIGINT,
  campus_id SMALLINT,
  systems TEXT[],
  constraint users_pkey primary key (user_id),
  constraint users_email_key unique (email),
  constraint users_username_key unique (username),
  constraint users_ismis_id_unique UNIQUE (ismis_id)
);

-- Add missing columns if table already exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'users' AND table_schema = 'public') THEN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'is_active') THEN
      ALTER TABLE public.users ADD COLUMN is_active boolean null default true;
    END IF;
  END IF;
END $$;

-- Add foreign key constraints
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'users' AND column_name = 'auth_user_id' AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'users_auth_user_id_fkey'
  ) THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_auth_user_id_fkey
      FOREIGN KEY (auth_user_id) REFERENCES profiles (id) ON DELETE SET NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'users' AND column_name = 'auth_user_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_users_auth_user_id;
    CREATE INDEX idx_users_auth_user_id ON public.users (auth_user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'users' AND column_name = 'ismis_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_users_ismis_id;
    CREATE INDEX idx_users_ismis_id ON public.users (ismis_id);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'users' AND column_name = 'campus_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_users_campus_id;
    CREATE INDEX idx_users_campus_id ON public.users (campus_id);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'users' AND column_name = 'designation_id' AND table_schema = 'public'
  ) THEN
    DROP INDEX IF EXISTS idx_users_designation_id;
    CREATE INDEX idx_users_designation_id ON public.users (designation_id);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Seed offices and clearance type templates
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  c_id SMALLINT;
BEGIN
  FOR c_id IN SELECT id FROM campuses LOOP
    INSERT INTO offices (campus_id, office_key, title, sort_order) VALUES
      (c_id, 'scholarship_and_admission', 'Scholarship and Admission', 1),
      (c_id, 'student_discipline', 'Student Discipline', 2),
      (c_id, 'guidance_and_counseling_services', 'Guidance and Counseling Services', 3),
      (c_id, 'health_and_wellness_services', 'Health and Wellness Services', 4),
      (c_id, 'sports_development', 'Sports Development', 5),
      (c_id, 'culture_and_arts_affair', 'Culture and Arts Affair', 6),
      (c_id, 'housing_and_resident_services', 'Housing and Resident Services', 7),
      (c_id, 'alumni_relations', 'Alumni Relations', 8),
      (c_id, 'student_government', 'Student Government', 9),
      (c_id, 'student_organization', 'Student Organization', 10),
      (c_id, 'student_publication', 'Student Publication', 11),
      (c_id, 'fstlp', 'FSTLP', 12),
      (c_id, 'students_with_special_needs_services', 'Students with Special Needs Services', 13),
      (c_id, 'student_development_services', 'Student Development Services', 14)
    ON CONFLICT (campus_id, office_key) DO NOTHING;

    INSERT INTO clearance_type_offices (campus_id, clearance_type, office_key, title_override, sort_order) VALUES
      (c_id, 'internal', 'scholarship_and_admission', NULL, 1),
      (c_id, 'internal', 'student_discipline', NULL, 2),
      (c_id, 'internal', 'guidance_and_counseling_services', NULL, 3),
      (c_id, 'internal', 'health_and_wellness_services', NULL, 4),
      (c_id, 'internal', 'sports_development', NULL, 5),
      (c_id, 'internal', 'culture_and_arts_affair', NULL, 6),
      (c_id, 'internal', 'housing_and_resident_services', NULL, 7),
      (c_id, 'internal', 'alumni_relations', NULL, 8),
      (c_id, 'internal', 'student_government', NULL, 9),
      (c_id, 'internal', 'student_organization', NULL, 10),
      (c_id, 'internal', 'student_publication', NULL, 11),
      (c_id, 'internal', 'fstlp', NULL, 12),
      (c_id, 'internal', 'student_development_services', NULL, 13)
    ON CONFLICT (campus_id, clearance_type, office_key) DO NOTHING;

    INSERT INTO clearance_type_offices (campus_id, clearance_type, office_key, title_override, sort_order) VALUES
      (c_id, 'graduating', 'cashier', NULL, 1),
      (c_id, 'graduating', 'librarian', NULL, 2),
      (c_id, 'graduating', 'registrar', NULL, 3),
      (c_id, 'graduating', 'director_sas', NULL, 4),
      (c_id, 'graduating', 'gso_adviser', NULL, 5),
      (c_id, 'graduating', 'dean', 'College Dean', 6),
      (c_id, 'graduating', 'research_coordinator', NULL, 7),
      (c_id, 'graduating', 'toga_incharge', NULL, 8),
      (c_id, 'graduating', 'alumni', NULL, 9)
    ON CONFLICT (campus_id, clearance_type, office_key) DO NOTHING;

    INSERT INTO clearance_type_offices (campus_id, clearance_type, office_key, title_override, sort_order) VALUES
      (c_id, 'non_graduating', 'cashier', NULL, 1),
      (c_id, 'non_graduating', 'librarian', NULL, 2),
      (c_id, 'non_graduating', 'director_sas', NULL, 3),
      (c_id, 'non_graduating', 'dean', 'Dean', 4)
    ON CONFLICT (campus_id, clearance_type, office_key) DO NOTHING;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- Seed default ranks for all campuses
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'ranks' AND column_name = 'campus_id'
  ) THEN
    INSERT INTO ranks (campus_id, rank_key, title, is_active, sort_order)
    SELECT 
      id,
      'lead',
      'Lead',
      true,
      1
    FROM campuses
    WHERE NOT EXISTS (
      SELECT 1 FROM ranks WHERE campus_id = campuses.id AND rank_key = 'lead'
    );

    INSERT INTO ranks (campus_id, rank_key, title, is_active, sort_order)
    SELECT 
      id,
      'senior',
      'Senior',
      true,
      2
    FROM campuses
    WHERE NOT EXISTS (
      SELECT 1 FROM ranks WHERE campus_id = campuses.id AND rank_key = 'senior'
    );

    INSERT INTO ranks (campus_id, rank_key, title, is_active, sort_order)
    SELECT 
      id,
      'junior',
      'Junior',
      true,
      3
    FROM campuses
    WHERE NOT EXISTS (
      SELECT 1 FROM ranks WHERE campus_id = campuses.id AND rank_key = 'junior'
    );

    INSERT INTO ranks (campus_id, rank_key, title, is_active, sort_order)
    SELECT 
      id,
      'staff',
      'Staff',
      true,
      4
    FROM campuses
    WHERE NOT EXISTS (
      SELECT 1 FROM ranks WHERE campus_id = campuses.id AND rank_key = 'staff'
    );
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Helper functions and triggers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at triggers to all relevant tables
DROP TRIGGER IF EXISTS tr_profiles_updated_at ON profiles;
CREATE TRIGGER tr_profiles_updated_at
  BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS tr_campus_admins_updated_at ON campus_admins;
CREATE TRIGGER tr_campus_admins_updated_at
  BEFORE UPDATE ON campus_admins FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS tr_students_updated_at ON students;
CREATE TRIGGER tr_students_updated_at
  BEFORE UPDATE ON students FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS tr_staff_users_updated_at ON staff_users;
CREATE TRIGGER tr_staff_users_updated_at
  BEFORE UPDATE ON staff_users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS tr_clearances_updated_at ON clearances;
CREATE TRIGGER tr_clearances_updated_at
  BEFORE UPDATE ON clearances FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS tr_student_clearances_updated_at ON student_clearances;
CREATE TRIGGER tr_student_clearances_updated_at
  BEFORE UPDATE ON student_clearances FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS tr_held_students_updated_at ON held_students;
CREATE TRIGGER tr_held_students_updated_at
  BEFORE UPDATE ON held_students FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS tr_cleared_students_updated_at ON cleared_students;
CREATE TRIGGER tr_cleared_students_updated_at
  BEFORE UPDATE ON cleared_students FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS tr_student_roster_periods_updated_at ON student_roster_periods;
CREATE TRIGGER tr_student_roster_periods_updated_at
  BEFORE UPDATE ON student_roster_periods FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS tr_office_requirements_updated_at ON office_requirements;
CREATE TRIGGER tr_office_requirements_updated_at
  BEFORE UPDATE ON office_requirements FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS tr_offices_updated_at ON offices;
CREATE TRIGGER tr_offices_updated_at
  BEFORE UPDATE ON offices FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS tr_ct_offices_updated_at ON clearance_type_offices;
CREATE TRIGGER tr_ct_offices_updated_at
  BEFORE UPDATE ON clearance_type_offices FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS tr_systems_updated_at ON systems;
CREATE TRIGGER tr_systems_updated_at
  BEFORE UPDATE ON systems FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS tr_ranks_updated_at ON ranks;
CREATE TRIGGER tr_ranks_updated_at
  BEFORE UPDATE ON ranks FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS tr_departments_updated_at ON departments;
CREATE TRIGGER tr_departments_updated_at
  BEFORE UPDATE ON departments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS postgraduate_education_titles_updated_at_trigger ON postgraduate_education_titles;
CREATE TRIGGER postgraduate_education_titles_updated_at_trigger
BEFORE UPDATE ON postgraduate_education_titles
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- ---------------------------------------------------------------------------
-- Auth trigger
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_role TEXT;
  v_login_id TEXT;
  v_campus_id SMALLINT;
BEGIN
  v_login_id := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'login_id'), ''),
    NULLIF(TRIM(NEW.email), '')
  );
  
  IF v_login_id IS NULL THEN
    RETURN NEW;
  END IF;

  BEGIN
    v_role := NEW.raw_user_meta_data->>'role';
  EXCEPTION WHEN OTHERS THEN
    v_role := 'student';
  END;

  BEGIN
    v_campus_id := (NEW.raw_user_meta_data->>'campus_id')::SMALLINT;
  EXCEPTION WHEN OTHERS THEN
    v_campus_id := NULL;
  END;

  IF v_role <> 'super_admin' AND v_role <> 'student' AND v_campus_id IS NULL THEN
    RAISE EXCEPTION 'campus_id is required for role %', v_role;
  END IF;

  BEGIN
    INSERT INTO public.profiles (id, login_id, role, campus_id, full_name, office)
    VALUES (
      NEW.id,
      v_login_id,
      v_role,
      v_campus_id,
      NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
      NULLIF(TRIM(NEW.raw_user_meta_data->>'office'), '')
    )
    ON CONFLICT (id) DO UPDATE SET
      login_id = EXCLUDED.login_id,
      role = EXCLUDED.role,
      campus_id = EXCLUDED.campus_id,
      full_name = EXCLUDED.full_name,
      office = EXCLUDED.office,
      updated_at = now();
  EXCEPTION WHEN unique_violation THEN
    UPDATE public.profiles SET
      role = v_role,
      campus_id = v_campus_id,
      full_name = NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
      office = NULLIF(TRIM(NEW.raw_user_meta_data->>'office'), ''),
      updated_at = now()
    WHERE login_id = v_login_id;
  END;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ---------------------------------------------------------------------------
-- Register student function
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION register_student(
  p_id UUID,
  p_email TEXT,
  p_student_id TEXT,
  p_role TEXT,
  p_campus_id SMALLINT
) RETURNS TABLE (success BOOLEAN, user_id UUID, message TEXT) AS $$
DECLARE
  v_user_id UUID;
BEGIN
  IF p_campus_id IS NULL AND p_role <> 'super_admin' THEN
    RETURN QUERY SELECT false, NULL::UUID, 'Campus ID is required for non-super_admin roles'::TEXT;
    RETURN;
  END IF;

  INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  VALUES (
    p_id,
    p_email,
    NOW(),
    jsonb_build_object('student_id', p_student_id),
    NOW(),
    NOW()
  )
  ON CONFLICT (email) DO UPDATE SET updated_at = NOW()
  RETURNING id INTO v_user_id;

  IF v_user_id IS NULL THEN
    SELECT id INTO v_user_id FROM auth.users WHERE email = p_email LIMIT 1;
    IF v_user_id IS NULL THEN
      RETURN QUERY SELECT false, NULL::UUID, 'Failed to create or find auth user'::TEXT;
      RETURN;
    END IF;
  END IF;

  INSERT INTO profiles (id, login_id, role, campus_id)
  VALUES (v_user_id, p_student_id, p_role, p_campus_id)
  ON CONFLICT (id) DO UPDATE SET updated_at = NOW()
  RETURNING true, v_user_id, 'Student registered successfully'::TEXT;

EXCEPTION WHEN OTHERS THEN
  RETURN QUERY SELECT false, NULL::UUID, ('Error: '::TEXT || SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ---------------------------------------------------------------------------
-- Enable RLS on all tables
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'profiles' AND table_schema = 'public') THEN
    ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'super_admins' AND table_schema = 'public') THEN
    ALTER TABLE super_admins ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'campus_admins' AND table_schema = 'public') THEN
    ALTER TABLE campus_admins ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'students' AND table_schema = 'public') THEN
    ALTER TABLE students ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'staff_users' AND table_schema = 'public') THEN
    ALTER TABLE staff_users ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'clearances' AND table_schema = 'public') THEN
    ALTER TABLE clearances ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'clearance_offices' AND table_schema = 'public') THEN
    ALTER TABLE clearance_offices ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'student_clearances' AND table_schema = 'public') THEN
    ALTER TABLE student_clearances ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'student_clearance_statuses' AND table_schema = 'public') THEN
    ALTER TABLE student_clearance_statuses ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'campuses' AND table_schema = 'public') THEN
    ALTER TABLE campuses ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'magic_links' AND table_schema = 'public') THEN
    ALTER TABLE magic_links ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'otp_codes' AND table_schema = 'public') THEN
    ALTER TABLE otp_codes ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'held_students' AND table_schema = 'public') THEN
    ALTER TABLE held_students ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'cleared_students' AND table_schema = 'public') THEN
    ALTER TABLE cleared_students ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'student_roster_periods' AND table_schema = 'public') THEN
    ALTER TABLE student_roster_periods ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'student_roster_members' AND table_schema = 'public') THEN
    ALTER TABLE student_roster_members ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'office_requirements' AND table_schema = 'public') THEN
    ALTER TABLE office_requirements ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'offices' AND table_schema = 'public') THEN
    ALTER TABLE offices ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'clearance_types' AND table_schema = 'public') THEN
    ALTER TABLE clearance_types ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'clearance_type_offices' AND table_schema = 'public') THEN
    ALTER TABLE clearance_type_offices ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'systems' AND table_schema = 'public') THEN
    ALTER TABLE systems ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'system_access' AND table_schema = 'public') THEN
    ALTER TABLE system_access ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_roles' AND table_schema = 'public') THEN
    ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'roles' AND table_schema = 'public') THEN
    ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_role_assignments' AND table_schema = 'public') THEN
    ALTER TABLE user_role_assignments ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'ranks' AND table_schema = 'public') THEN
    ALTER TABLE ranks ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'designations' AND table_schema = 'public') THEN
    ALTER TABLE designations ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'departments' AND table_schema = 'public') THEN
    ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'users' AND table_schema = 'public') THEN
    ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- RLS Policies
-- ---------------------------------------------------------------------------

-- Campuses
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'campuses' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS campuses_select ON campuses;
    CREATE POLICY campuses_select ON campuses
      FOR SELECT TO authenticated USING (true);
  END IF;
END $$;

-- Profiles
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'profiles' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS profiles_select_own ON profiles;
    CREATE POLICY profiles_select_own ON profiles
      FOR SELECT TO authenticated USING (id = auth.uid());

    DROP POLICY IF EXISTS profiles_update_own ON profiles;
    CREATE POLICY profiles_update_own ON profiles
      FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

    DROP POLICY IF EXISTS profiles_insert_service ON profiles;
    CREATE POLICY profiles_insert_service ON profiles
      FOR INSERT WITH CHECK (true);
  END IF;
END $$;

-- Super admins
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'super_admins' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS super_admins_all ON super_admins;
    CREATE POLICY super_admins_all ON super_admins
      FOR ALL TO service_role USING (true);
  END IF;
END $$;

-- Campus admins
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'campus_admins' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS campus_admins_super ON campus_admins;
    CREATE POLICY campus_admins_super ON campus_admins
      FOR ALL TO service_role USING (true);

    DROP POLICY IF EXISTS campus_admins_read_own ON campus_admins;
    CREATE POLICY campus_admins_read_own ON campus_admins
      FOR SELECT TO authenticated USING (auth_user_id = auth.uid());
  END IF;
END $$;

-- Students
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'students' AND table_schema = 'public') THEN
    IF EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'students' AND column_name = 'campus_id' AND table_schema = 'public'
    ) THEN
      DROP POLICY IF EXISTS students_admin_campus ON students;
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
    END IF;

    IF EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'students' AND column_name = 'auth_user_id' AND table_schema = 'public'
    ) THEN
      DROP POLICY IF EXISTS students_read_self ON students;
      CREATE POLICY students_read_self ON students
        FOR SELECT TO authenticated USING (auth_user_id = auth.uid());
    END IF;
  END IF;
END $$;

-- Staff
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'staff_users' AND table_schema = 'public') THEN
    IF EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'staff_users' AND column_name = 'campus_id' AND table_schema = 'public'
    ) THEN
      DROP POLICY IF EXISTS staff_admin_campus ON staff_users;
      CREATE POLICY staff_admin_campus ON staff_users
        FOR ALL TO authenticated
        USING (
          (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
          OR (SELECT role FROM profiles WHERE id = auth.uid()) = 'super_admin'
          OR ismis_id::text = (SELECT login_id FROM profiles WHERE id = auth.uid())
          AND campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
        );
    END IF;

    IF EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'staff_users' AND column_name = 'auth_user_id' AND table_schema = 'public'
    ) THEN
      DROP POLICY IF EXISTS staff_read_self ON staff_users;
      CREATE POLICY staff_read_self ON staff_users
        FOR SELECT TO authenticated USING (auth_user_id = auth.uid());
    END IF;
  END IF;
END $$;

-- Clearances
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'clearances' AND table_schema = 'public') THEN
    IF EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'clearances' AND column_name = 'campus_id' AND table_schema = 'public'
    ) THEN
      DROP POLICY IF EXISTS clearances_campus ON clearances;
      CREATE POLICY clearances_campus ON clearances
        FOR ALL TO authenticated
        USING (
          (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
          AND campus_id = (SELECT campus_id FROM profiles WHERE id = auth.uid())
        );
    END IF;
  END IF;
END $$;

-- Student clearance statuses
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'student_clearance_statuses' AND table_schema = 'public') THEN
    IF EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'users' AND column_name = 'ismis_id' AND table_schema = 'public'
    ) THEN
      DROP POLICY IF EXISTS scs_office_update ON student_clearance_statuses;
      CREATE POLICY scs_office_update ON student_clearance_statuses
        FOR UPDATE TO authenticated
        USING (
          EXISTS (
            SELECT 1
            FROM clearance_offices co
            JOIN users u ON u.ismis_id = co.staff_ismis_id
            WHERE co.office_id = student_clearance_statuses.office_id
              AND u.auth_user_id = auth.uid()
          )
        );
    END IF;

    DROP POLICY IF EXISTS scs_read_campus ON student_clearance_statuses;
    CREATE POLICY scs_read_campus ON student_clearance_statuses
      FOR SELECT TO authenticated USING (true);
  END IF;
END $$;

-- Held students
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'held_students' AND table_schema = 'public') THEN
    IF EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'users' AND column_name = 'ismis_id' AND table_schema = 'public'
    ) THEN
      DROP POLICY IF EXISTS hold_insert_office ON held_students;
      CREATE POLICY hold_insert_office ON held_students
        FOR INSERT TO authenticated
        WITH CHECK (
          EXISTS (
            SELECT 1
            FROM clearance_offices co
            JOIN users u ON u.ismis_id = co.staff_ismis_id
            WHERE co.office_id = held_students.office_id
              AND u.auth_user_id = auth.uid()
          )
        );

      DROP POLICY IF EXISTS hold_select_office ON held_students;
      CREATE POLICY hold_select_office ON held_students
        FOR SELECT TO authenticated
        USING (
          EXISTS (
            SELECT 1
            FROM clearance_offices co
            JOIN users u ON u.ismis_id = co.staff_ismis_id
            WHERE co.office_id = held_students.office_id
              AND u.auth_user_id = auth.uid()
          )
        );

      DROP POLICY IF EXISTS hold_update_office ON held_students;
      CREATE POLICY hold_update_office ON held_students
        FOR UPDATE TO authenticated
        USING (
          EXISTS (
            SELECT 1
            FROM clearance_offices co
            JOIN users u ON u.ismis_id = co.staff_ismis_id
            WHERE co.office_id = held_students.office_id
              AND u.auth_user_id = auth.uid()
          )
        );

      DROP POLICY IF EXISTS hold_delete_office ON held_students;
      CREATE POLICY hold_delete_office ON held_students
        FOR DELETE TO authenticated
        USING (
          EXISTS (
            SELECT 1
            FROM clearance_offices co
            JOIN users u ON u.ismis_id = co.staff_ismis_id
            WHERE co.office_id = held_students.office_id
              AND u.auth_user_id = auth.uid()
          )
        );
    END IF;

    DROP POLICY IF EXISTS hold_select_admin ON held_students;
    CREATE POLICY hold_select_admin ON held_students
      FOR SELECT TO authenticated
      USING (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
      );
  END IF;
END $$;

-- Cleared students
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'cleared_students' AND table_schema = 'public') THEN
    IF EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'users' AND column_name = 'ismis_id' AND table_schema = 'public'
    ) THEN
      DROP POLICY IF EXISTS clear_insert_office ON cleared_students;
      CREATE POLICY clear_insert_office ON cleared_students
        FOR INSERT TO authenticated
        WITH CHECK (
          EXISTS (
            SELECT 1
            FROM clearance_offices co
            JOIN users u ON u.ismis_id = co.staff_ismis_id
            WHERE co.office_id = cleared_students.office_id
              AND u.auth_user_id = auth.uid()
          )
        );

      DROP POLICY IF EXISTS clear_select_office ON cleared_students;
      CREATE POLICY clear_select_office ON cleared_students
        FOR SELECT TO authenticated
        USING (
          EXISTS (
            SELECT 1
            FROM clearance_offices co
            JOIN users u ON u.ismis_id = co.staff_ismis_id
            WHERE co.office_id = cleared_students.office_id
              AND u.auth_user_id = auth.uid()
          )
        );
    END IF;

    DROP POLICY IF EXISTS clear_select_admin ON cleared_students;
    CREATE POLICY clear_select_admin ON cleared_students
      FOR SELECT TO authenticated
      USING (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
      );
  END IF;
END $$;

-- Student roster periods
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'student_roster_periods' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS roster_period_insert_admin ON student_roster_periods;
    CREATE POLICY roster_period_insert_admin ON student_roster_periods
      FOR INSERT TO authenticated
      WITH CHECK (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
      );

    DROP POLICY IF EXISTS roster_period_select_admin ON student_roster_periods;
    CREATE POLICY roster_period_select_admin ON student_roster_periods
      FOR SELECT TO authenticated
      USING (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
      );

    DROP POLICY IF EXISTS roster_period_update_admin ON student_roster_periods;
    CREATE POLICY roster_period_update_admin ON student_roster_periods
      FOR UPDATE TO authenticated
      USING (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
      );

    DROP POLICY IF EXISTS roster_period_delete_admin ON student_roster_periods;
    CREATE POLICY roster_period_delete_admin ON student_roster_periods
      FOR DELETE TO authenticated
      USING (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
      );
  END IF;
END $$;

-- Student roster members
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'student_roster_members' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS roster_member_insert_admin ON student_roster_members;
    CREATE POLICY roster_member_insert_admin ON student_roster_members
      FOR INSERT TO authenticated
      WITH CHECK (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
      );

    DROP POLICY IF EXISTS roster_member_select_admin ON student_roster_members;
    CREATE POLICY roster_member_select_admin ON student_roster_members
      FOR SELECT TO authenticated
      USING (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
      );

    DROP POLICY IF EXISTS roster_member_delete_admin ON student_roster_members;
    CREATE POLICY roster_member_delete_admin ON student_roster_members
      FOR DELETE TO authenticated
      USING (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin', 'registrar')
      );
  END IF;
END $$;

-- Office requirements
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'office_requirements' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS requirement_select_authenticated ON office_requirements;
    CREATE POLICY requirement_select_authenticated ON office_requirements
      FOR SELECT TO authenticated USING (true);

    DROP POLICY IF EXISTS requirement_insert_office ON office_requirements;
    CREATE POLICY requirement_insert_office ON office_requirements
      FOR INSERT TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1
          FROM staff_users su
          WHERE su.auth_user_id = auth.uid()
            AND su.office = office_requirements.office_key
            AND su.campus_id = office_requirements.campus_id
        )
      );

    DROP POLICY IF EXISTS requirement_update_office ON office_requirements;
    CREATE POLICY requirement_update_office ON office_requirements
      FOR UPDATE TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM staff_users su
          WHERE su.auth_user_id = auth.uid()
            AND su.office = office_requirements.office_key
            AND su.campus_id = office_requirements.campus_id
        )
      );

    DROP POLICY IF EXISTS requirement_delete_office ON office_requirements;
    CREATE POLICY requirement_delete_office ON office_requirements
      FOR DELETE TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM staff_users su
          WHERE su.auth_user_id = auth.uid()
            AND su.office = office_requirements.office_key
            AND su.campus_id = office_requirements.campus_id
        )
      );
  END IF;
END $$;

-- Offices
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'offices' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS offices_select_authenticated ON offices;
    CREATE POLICY offices_select_authenticated ON offices
      FOR SELECT TO authenticated USING (true);
  END IF;
END $$;

-- Clearance types
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'clearance_types' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS clearance_types_select_authenticated ON clearance_types;
    CREATE POLICY clearance_types_select_authenticated ON clearance_types
      FOR SELECT TO authenticated USING (true);

    DROP POLICY IF EXISTS clearance_types_insert_service ON clearance_types;
    CREATE POLICY clearance_types_insert_service ON clearance_types
      FOR INSERT TO service_role WITH CHECK (true);

    DROP POLICY IF EXISTS clearance_types_update_service ON clearance_types;
    CREATE POLICY clearance_types_update_service ON clearance_types
      FOR UPDATE TO service_role WITH CHECK (true);

    DROP POLICY IF EXISTS clearance_types_delete_service ON clearance_types;
    CREATE POLICY clearance_types_delete_service ON clearance_types
      FOR DELETE TO service_role USING (true);
  END IF;
END $$;

-- Clearance type offices
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'clearance_type_offices' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS ct_offices_select_authenticated ON clearance_type_offices;
    CREATE POLICY ct_offices_select_authenticated ON clearance_type_offices
      FOR SELECT TO authenticated USING (true);
  END IF;
END $$;

-- Systems
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'systems' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS "Admins can view all systems" ON systems;
    CREATE POLICY "Admins can view all systems" ON systems
      FOR SELECT TO authenticated
      USING (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
      );

    DROP POLICY IF EXISTS "Admins can insert systems" ON systems;
    CREATE POLICY "Admins can insert systems" ON systems
      FOR INSERT TO authenticated
      WITH CHECK (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
      );

    DROP POLICY IF EXISTS "Admins can update systems" ON systems;
    CREATE POLICY "Admins can update systems" ON systems
      FOR UPDATE TO authenticated
      USING (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
      )
      WITH CHECK (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
      );

    DROP POLICY IF EXISTS "Admins can delete systems" ON systems;
    CREATE POLICY "Admins can delete systems" ON systems
      FOR DELETE TO authenticated
      USING (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
      );

    IF EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'systems' AND column_name = 'campus_id' AND table_schema = 'public'
    ) THEN
      DROP POLICY IF EXISTS "Users can view active systems for their campus" ON systems;
      CREATE POLICY "Users can view active systems for their campus" ON systems
        FOR SELECT TO authenticated
        USING (
          is_active = true
          AND campus_id = (
            SELECT campus_id FROM profiles
            WHERE profiles.id = auth.uid()
            LIMIT 1
          )
        );
    END IF;
  END IF;
END $$;

-- System access
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'system_access' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS "Admins can view all system access" ON system_access;
    CREATE POLICY "Admins can view all system access" ON system_access
      FOR SELECT TO authenticated
      USING (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
      );

    DROP POLICY IF EXISTS "Admins can insert system access" ON system_access;
    CREATE POLICY "Admins can insert system access" ON system_access
      FOR INSERT TO authenticated
      WITH CHECK (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
      );

    DROP POLICY IF EXISTS "Admins can update system access" ON system_access;
    CREATE POLICY "Admins can update system access" ON system_access
      FOR UPDATE TO authenticated
      USING (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
      )
      WITH CHECK (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
      );

    DROP POLICY IF EXISTS "Admins can delete system access" ON system_access;
    CREATE POLICY "Admins can delete system access" ON system_access
      FOR DELETE TO authenticated
      USING (
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'super_admin')
      );

    DROP POLICY IF EXISTS "Users can view their own system access" ON system_access;
    CREATE POLICY "Users can view their own system access" ON system_access
      FOR SELECT TO authenticated
      USING (
        (user_type = 'student' AND user_id = (SELECT CAST(login_id AS BIGINT) FROM profiles WHERE id = auth.uid() LIMIT 1))
        OR
        (user_type = 'staff' AND user_id = (SELECT CAST(login_id AS BIGINT) FROM profiles WHERE id = auth.uid() LIMIT 1))
      );
  END IF;
END $$;

-- User roles
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_roles' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS user_roles_select_authenticated ON user_roles;
    CREATE POLICY user_roles_select_authenticated ON user_roles
      FOR SELECT TO authenticated USING (true);

    DROP POLICY IF EXISTS user_roles_insert_service ON user_roles;
    CREATE POLICY user_roles_insert_service ON user_roles
      FOR INSERT TO service_role WITH CHECK (true);

    DROP POLICY IF EXISTS user_roles_update_service ON user_roles;
    CREATE POLICY user_roles_update_service ON user_roles
      FOR UPDATE TO service_role WITH CHECK (true);

    DROP POLICY IF EXISTS user_roles_delete_service ON user_roles;
    CREATE POLICY user_roles_delete_service ON user_roles
      FOR DELETE TO service_role USING (true);
  END IF;
END $$;

-- Roles
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'roles' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS "Super admins can view all roles" ON roles;
    CREATE POLICY "Super admins can view all roles" ON roles
      FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles 
          WHERE id = auth.uid() AND role = 'super_admin'
        )
      );

    DROP POLICY IF EXISTS "Super admins can insert roles" ON roles;
    CREATE POLICY "Super admins can insert roles" ON roles
      FOR INSERT TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM profiles 
          WHERE id = auth.uid() AND role = 'super_admin'
        )
      );

    DROP POLICY IF EXISTS "Super admins can update roles" ON roles;
    CREATE POLICY "Super admins can update roles" ON roles
      FOR UPDATE TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles 
          WHERE id = auth.uid() AND role = 'super_admin'
        )
      );

    DROP POLICY IF EXISTS "Super admins can delete roles" ON roles;
    CREATE POLICY "Super admins can delete roles" ON roles
      FOR DELETE TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles 
          WHERE id = auth.uid() AND role = 'super_admin'
        )
      );

    DROP POLICY IF EXISTS "Campus admins can view roles" ON roles;
    CREATE POLICY "Campus admins can view roles" ON roles
      FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM campus_admins
          WHERE c_admin_id = auth.uid()::text
        )
      );
  END IF;
END $$;

-- User role assignments
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_role_assignments' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS "Campus admins can view user roles for their campus" ON user_role_assignments;
    CREATE POLICY "Campus admins can view user roles for their campus" ON user_role_assignments
      FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles p
          JOIN campus_admins ca ON ca.campus_id = p.campus_id
          WHERE p.id = user_role_assignments.user_id AND ca.c_admin_id = auth.uid()::text
        )
      );

    DROP POLICY IF EXISTS "Campus admins can insert user roles for their campus" ON user_role_assignments;
    CREATE POLICY "Campus admins can insert user roles for their campus" ON user_role_assignments
      FOR INSERT TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM profiles p
          JOIN campus_admins ca ON ca.campus_id = p.campus_id
          WHERE p.id = user_role_assignments.user_id AND ca.c_admin_id = auth.uid()::text
        )
      );

    DROP POLICY IF EXISTS "Campus admins can update user roles for their campus" ON user_role_assignments;
    CREATE POLICY "Campus admins can update user roles for their campus" ON user_role_assignments
      FOR UPDATE TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles p
          JOIN campus_admins ca ON ca.campus_id = p.campus_id
          WHERE p.id = user_role_assignments.user_id AND ca.c_admin_id = auth.uid()::text
        )
      );

    DROP POLICY IF EXISTS "Campus admins can delete user roles for their campus" ON user_role_assignments;
    CREATE POLICY "Campus admins can delete user roles for their campus" ON user_role_assignments
      FOR DELETE TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles p
          JOIN campus_admins ca ON ca.campus_id = p.campus_id
          WHERE p.id = user_role_assignments.user_id AND ca.c_admin_id = auth.uid()::text
        )
      );

    DROP POLICY IF EXISTS "Super admins can view all user roles" ON user_role_assignments;
    CREATE POLICY "Super admins can view all user roles" ON user_role_assignments
      FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles 
          WHERE id = auth.uid() AND role = 'super_admin'
        )
      );

    DROP POLICY IF EXISTS "Super admins can insert user roles" ON user_role_assignments;
    CREATE POLICY "Super admins can insert user roles" ON user_role_assignments
      FOR INSERT TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM profiles 
          WHERE id = auth.uid() AND role = 'super_admin'
        )
      );

    DROP POLICY IF EXISTS "Super admins can update user roles" ON user_role_assignments;
    CREATE POLICY "Super admins can update user roles" ON user_role_assignments
      FOR UPDATE TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles 
          WHERE id = auth.uid() AND role = 'super_admin'
        )
      );

    DROP POLICY IF EXISTS "Super admins can delete user roles" ON user_role_assignments;
    CREATE POLICY "Super admins can delete user roles" ON user_role_assignments
      FOR DELETE TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles 
          WHERE id = auth.uid() AND role = 'super_admin'
        )
      );
  END IF;
END $$;

-- Ranks
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'ranks' AND table_schema = 'public') THEN
    IF EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'ranks' AND column_name = 'campus_id'
    ) THEN
      DROP POLICY IF EXISTS "Campus admins can view ranks for their campus" ON ranks;
      CREATE POLICY "Campus admins can view ranks for their campus" ON ranks
        FOR SELECT TO authenticated
        USING (
          campus_id = (
            SELECT campus_id
            FROM campus_admins
            WHERE c_admin_id = auth.uid()::text
          )
        );

      DROP POLICY IF EXISTS "Campus admins can insert ranks for their campus" ON ranks;
      CREATE POLICY "Campus admins can insert ranks for their campus" ON ranks
        FOR INSERT TO authenticated
        WITH CHECK (
          campus_id = (
            SELECT campus_id
            FROM campus_admins
            WHERE c_admin_id = auth.uid()::text
          )
        );

      DROP POLICY IF EXISTS "Campus admins can update ranks for their campus" ON ranks;
      CREATE POLICY "Campus admins can update ranks for their campus" ON ranks
        FOR UPDATE TO authenticated
        USING (
          campus_id = (
            SELECT campus_id
            FROM campus_admins
            WHERE c_admin_id = auth.uid()::text
          )
        );

      DROP POLICY IF EXISTS "Campus admins can delete ranks for their campus" ON ranks;
      CREATE POLICY "Campus admins can delete ranks for their campus" ON ranks
        FOR DELETE TO authenticated
        USING (
          campus_id = (
            SELECT campus_id
            FROM campus_admins
            WHERE c_admin_id = auth.uid()::text
          )
        );
    END IF;

    DROP POLICY IF EXISTS "Super admins can view all ranks" ON ranks;
    CREATE POLICY "Super admins can view all ranks" ON ranks
      FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles 
          WHERE id = auth.uid() AND role = 'super_admin'
        )
      );

    DROP POLICY IF EXISTS "Super admins can insert ranks" ON ranks;
    CREATE POLICY "Super admins can insert ranks" ON ranks
      FOR INSERT TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM profiles 
          WHERE id = auth.uid() AND role = 'super_admin'
        )
      );

    DROP POLICY IF EXISTS "Super admins can update ranks" ON ranks;
    CREATE POLICY "Super admins can update ranks" ON ranks
      FOR UPDATE TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles 
          WHERE id = auth.uid() AND role = 'super_admin'
        )
      );

    DROP POLICY IF EXISTS "Super admins can delete ranks" ON ranks;
    CREATE POLICY "Super admins can delete ranks" ON ranks
      FOR DELETE TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles 
          WHERE id = auth.uid() AND role = 'super_admin'
        )
      );
  END IF;
END $$;

-- Designations
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'designations' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS "Super admins can view all designations" ON designations;
    CREATE POLICY "Super admins can view all designations" ON designations
      FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles 
          WHERE id = auth.uid() AND role = 'super_admin'
        )
      );

    DROP POLICY IF EXISTS "Super admins can insert designations" ON designations;
    CREATE POLICY "Super admins can insert designations" ON designations
      FOR INSERT TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM profiles 
          WHERE id = auth.uid() AND role = 'super_admin'
        )
      );

    DROP POLICY IF EXISTS "Super admins can update designations" ON designations;
    CREATE POLICY "Super admins can update designations" ON designations
      FOR UPDATE TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles 
          WHERE id = auth.uid() AND role = 'super_admin'
        )
      );

    DROP POLICY IF EXISTS "Super admins can delete designations" ON designations;
    CREATE POLICY "Super admins can delete designations" ON designations
      FOR DELETE TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles 
          WHERE id = auth.uid() AND role = 'super_admin'
        )
      );

    DROP POLICY IF EXISTS "Campus admins can view designations" ON designations;
    CREATE POLICY "Campus admins can view designations" ON designations
      FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM campus_admins
          WHERE c_admin_id = auth.uid()::text
        )
      );
  END IF;
END $$;

-- Departments
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'departments' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS "Admins can manage departments" ON departments;
    CREATE POLICY "Admins can manage departments"
      ON departments
      FOR ALL
      USING (
        EXISTS (
          SELECT 1
          FROM profiles p
          JOIN campus_admins ca ON ca.auth_user_id = p.id
          WHERE p.id = auth.uid()
        )
      );

    DROP POLICY IF EXISTS "Authenticated users can read departments" ON departments;
    CREATE POLICY "Authenticated users can read departments"
      ON departments
      FOR SELECT
      TO authenticated
      USING (true);
  END IF;
END $$;

-- OTP codes
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'otp_codes' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS otp_codes_service_role ON otp_codes;
    CREATE POLICY otp_codes_service_role ON otp_codes
      FOR ALL TO service_role USING (true) WITH CHECK (true);

    IF EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'otp_codes' AND column_name = 'email'
    ) THEN
      DROP POLICY IF EXISTS otp_codes_read_self ON otp_codes;
      CREATE POLICY otp_codes_read_self ON otp_codes
        FOR SELECT TO authenticated
        USING (email = (SELECT email FROM auth.users WHERE id = auth.uid()));
    END IF;
  END IF;
END $$;

-- Users table
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'users' AND table_schema = 'public') THEN
    DROP POLICY IF EXISTS "Service role can manage users" ON public.users;
    CREATE POLICY "Service role can manage users" ON public.users
      FOR ALL TO service_role USING (true) WITH CHECK (true);

    DROP POLICY IF EXISTS "Users can read own record" ON public.users;
    CREATE POLICY "Users can read own record" ON public.users
      FOR SELECT TO authenticated USING (user_id = auth.uid());

    DROP POLICY IF EXISTS "Super admins can read all users" ON public.users;
    CREATE POLICY "Super admins can read all users" ON public.users
      FOR SELECT TO authenticated
      USING (
        (SELECT role FROM profiles WHERE id = auth.uid()) = 'super_admin'
      );

    DROP POLICY IF EXISTS "Campus admins can read users" ON public.users;
    CREATE POLICY "Campus admins can read users" ON public.users
      FOR SELECT TO authenticated
      USING (
        (SELECT c_admin_id FROM campus_admins WHERE auth_user_id = auth.uid()) IS NOT NULL
      );

    DROP POLICY IF EXISTS "Service role can insert users" ON public.users;
    CREATE POLICY "Service role can insert users" ON public.users
      FOR INSERT TO service_role WITH CHECK (true);

    DROP INDEX IF EXISTS idx_users_user_id;
    CREATE INDEX idx_users_user_id ON public.users (user_id);

    DROP INDEX IF EXISTS idx_users_username;
    CREATE INDEX idx_users_username ON public.users (username);

    IF EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'users' AND column_name = 'email' AND table_schema = 'public'
    ) THEN
      DROP INDEX IF EXISTS idx_users_email;
      CREATE INDEX idx_users_email ON public.users (email);
    END IF;

    IF EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'users' AND column_name = 'role' AND table_schema = 'public'
    ) THEN
      DROP INDEX IF EXISTS idx_users_role;
      CREATE INDEX idx_users_role ON public.users (role);
    END IF;
  END IF;
END $$;
