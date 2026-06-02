-- Cleanup script: Remove all test data to start fresh
-- Run this to clear existing student and staff records (keeps seed data)

-- Delete all magic links
DELETE FROM magic_links;

-- Delete all student clearance statuses
DELETE FROM student_clearance_statuses;

-- Delete all student clearances
DELETE FROM student_clearances;

-- Delete all students (except seed data)
-- For fresh start, delete all
DELETE FROM students WHERE school_id != 202100123;

-- Delete all staff users (except seed data)
DELETE FROM staff_users WHERE ismis_id NOT IN (10001, 20001);

-- Optional: Reset sequences if you want IDs to start from a specific number
-- ALTER SEQUENCE magic_links_id_seq RESTART WITH 1;
-- ALTER SEQUENCE student_clearances_id_seq RESTART WITH 1;
