-- Run this ONLY if you already applied the old DeZign script (tables with spaces / "User").
-- Safe to run on a fresh Supabase project (uses IF EXISTS).

DROP TABLE IF EXISTS student_clearance_status CASCADE;
DROP TABLE IF EXISTS clearance_office CASCADE;
DROP TABLE IF EXISTS student_clearance CASCADE;
DROP TABLE IF EXISTS "User" CASCADE;
DROP TABLE IF EXISTS student CASCADE;
DROP TABLE IF EXISTS admin CASCADE;
DROP TABLE IF EXISTS "Super Admin" CASCADE;
DROP TABLE IF EXISTS clearance CASCADE;

-- Legacy mixed-case names from some exports
DROP TABLE IF EXISTS "Student_Clearance_Status" CASCADE;
DROP TABLE IF EXISTS "Clearance_Office" CASCADE;
DROP TABLE IF EXISTS "Student_Clearance" CASCADE;
DROP TABLE IF EXISTS "Student" CASCADE;
DROP TABLE IF EXISTS "Admin" CASCADE;
DROP TABLE IF EXISTS "Clearance" CASCADE;
